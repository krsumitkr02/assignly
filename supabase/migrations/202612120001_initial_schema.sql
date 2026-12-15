create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null,
  avatar_url text,
  college text,
  created_at timestamptz not null default now()
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null check (char_length(description) between 1 and 3000),
  price numeric(10, 2) not null check (price > 0),
  submission_date date not null,
  attachment_url text,
  accepted_by uuid references public.profiles (id) on delete restrict,
  status text not null default 'available'
    check (status in ('available', 'accepted', 'submitted', 'revision_requested', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (accepted_by is null or accepted_by <> user_id),
  check (status <> 'available' or accepted_by is null),
  check (status = 'available' or accepted_by is not null)
);

create table public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  file_url text not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'revision_requested', 'approved')),
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete restrict,
  payer_id uuid not null references public.profiles (id) on delete restrict,
  receiver_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(10, 2) not null check (amount > 0),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  check (payer_id <> receiver_id)
);

create index assignments_marketplace_idx
  on public.assignments (status, created_at desc);
create index assignments_owner_idx
  on public.assignments (user_id, created_at desc);
create index assignments_assignee_idx
  on public.assignments (accepted_by, status);
create index assignment_submissions_assignment_idx
  on public.assignment_submissions (assignment_id, created_at desc);
create index transactions_assignment_idx
  on public.transactions (assignment_id, created_at desc);

create view public.public_profiles
with (security_invoker = false)
as
select id, full_name, avatar_url, college, created_at
from public.profiles;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger assignments_set_updated_at
before update on public.assignments
for each row execute function public.set_updated_at();

create or replace function public.prevent_profile_identity_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Profile identity must be changed through authentication';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_identity_changes
before update on public.profiles
for each row execute function public.prevent_profile_identity_changes();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Assignly member'),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.transactions enable row level security;

revoke all on public.profiles, public.assignments, public.assignment_submissions, public.transactions
from public, anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.assignments to anon, authenticated;
grant insert, update, delete on public.assignments to authenticated;
grant select on public.assignment_submissions, public.transactions to authenticated;
grant select on public.public_profiles to anon, authenticated;

create policy "Users read their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users update their own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users read visible assignments"
on public.assignments for select to anon, authenticated
using (
  status = 'available'
  or (select auth.uid()) = user_id
  or (select auth.uid()) = accepted_by
);

create policy "Users post their own assignments"
on public.assignments for insert to authenticated
with check ((select auth.uid()) = user_id and accepted_by is null and status = 'available');

create policy "Owners edit unassigned assignments"
on public.assignments for update to authenticated
using ((select auth.uid()) = user_id and accepted_by is null and status = 'available')
with check ((select auth.uid()) = user_id and accepted_by is null and status = 'available');

create policy "Owners delete unassigned assignments"
on public.assignments for delete to authenticated
using ((select auth.uid()) = user_id and accepted_by is null and status = 'available');

create policy "Participants read assignment submissions"
on public.assignment_submissions for select to authenticated
using (
  (select auth.uid()) = submitted_by
  or exists (
    select 1 from public.assignments a
    where a.id = assignment_id and a.user_id = (select auth.uid())
  )
);

create policy "Participants read transaction records"
on public.transactions for select to authenticated
using ((select auth.uid()) in (payer_id, receiver_id));

create or replace function public.accept_assignment(p_assignment_id uuid)
returns public.assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted_assignment public.assignments;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.assignments
  set accepted_by = auth.uid(), status = 'accepted'
  where id = p_assignment_id
    and user_id <> auth.uid()
    and accepted_by is null
    and submission_date >= current_date
    and status = 'available'
  returning * into accepted_assignment;

  if not found then
    raise exception 'Assignment is unavailable or cannot be accepted by this user';
  end if;

  return accepted_assignment;
end;
$$;

create or replace function public.submit_assignment(p_assignment_id uuid, p_file_url text)
returns public.assignment_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_submission public.assignment_submissions;
begin
  if auth.uid() is null or p_file_url is null or length(trim(p_file_url)) = 0 then
    raise exception 'Authentication and a submission file are required';
  end if;

  update public.assignments
  set status = 'submitted'
  where id = p_assignment_id
    and accepted_by = auth.uid()
    and status in ('accepted', 'revision_requested');

  if not found then
    raise exception 'Assignment is not accepting a submission from this user';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'submission-files'
      and o.name = p_file_url
      and (storage.foldername(o.name))[1] = auth.uid()::text
      and (storage.foldername(o.name))[2] = p_assignment_id::text
  ) then
    raise exception 'Submission file is missing or is not owned by this user';
  end if;

  insert into public.assignment_submissions (assignment_id, submitted_by, file_url)
  values (p_assignment_id, auth.uid(), p_file_url)
  returning * into new_submission;

  return new_submission;
end;
$$;

create or replace function public.review_assignment_submission(
  p_submission_id uuid,
  p_approved boolean
)
returns public.assignment_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewed_submission public.assignment_submissions;
  submission_assignment_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select s.assignment_id into submission_assignment_id
  from public.assignment_submissions s
  join public.assignments a on a.id = s.assignment_id
  where s.id = p_submission_id
    and s.status = 'submitted'
    and a.status = 'submitted'
    and a.user_id = auth.uid()
  for update of s, a;

  if not found then
    raise exception 'Submission not found or user is not the assignment owner';
  end if;

  update public.assignment_submissions
  set status = case when p_approved then 'approved' else 'revision_requested' end
  where id = p_submission_id
  returning * into reviewed_submission;

  update public.assignments
  set status = case when p_approved then 'completed' else 'revision_requested' end
  where id = submission_assignment_id;

  return reviewed_submission;
end;
$$;

revoke all on function public.accept_assignment(uuid) from public;
revoke all on function public.submit_assignment(uuid, text) from public;
revoke all on function public.review_assignment_submission(uuid, boolean) from public;
grant execute on function public.accept_assignment(uuid) to authenticated;
grant execute on function public.submit_assignment(uuid, text) to authenticated;
grant execute on function public.review_assignment_submission(uuid, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('assignment-files', 'assignment-files', false, 10485760, array['application/pdf']),
  ('submission-files', 'submission-files', false, 10485760, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Owners upload assignment PDFs"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'assignment-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and a.user_id = (select auth.uid())
      and a.accepted_by is null
      and a.status = 'available'
  )
);

create policy "Assignment participants read assignment PDFs"
on storage.objects for select to authenticated
using (
  bucket_id = 'assignment-files'
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and (a.user_id = (select auth.uid()) or a.accepted_by = (select auth.uid()))
  )
);

create policy "Assigned students upload submission PDFs"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'submission-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and a.accepted_by = (select auth.uid())
      and a.status in ('accepted', 'revision_requested')
  )
);

create policy "Assignment participants read submission PDFs"
on storage.objects for select to authenticated
using (
  bucket_id = 'submission-files'
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and (a.user_id = (select auth.uid()) or a.accepted_by = (select auth.uid()))
  )
);
