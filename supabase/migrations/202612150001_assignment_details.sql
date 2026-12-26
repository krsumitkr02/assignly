alter table public.assignments
  add column if not exists subject text not null default 'Other'
    check (char_length(subject) between 1 and 80),
  add column if not exists academic_level text not null default 'Undergraduate'
    check (char_length(academic_level) between 1 and 40);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.assignments'::regclass
      and conname = 'assignments_price_upper_bound'
  ) then
    alter table public.assignments
      add constraint assignments_price_upper_bound check (price <= 1000000);
  end if;
end;
$$;

create or replace function public.validate_assignment_deadline()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.submission_date < current_date then
    raise exception 'Submission deadline must be today or later';
  end if;
  return new;
end;
$$;

drop trigger if exists assignments_validate_deadline on public.assignments;
create trigger assignments_validate_deadline
before insert or update of submission_date on public.assignments
for each row execute function public.validate_assignment_deadline();

drop policy if exists "Owners remove unassigned assignment PDFs" on storage.objects;
create policy "Owners remove unassigned assignment PDFs"
on storage.objects for delete to authenticated
using (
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

drop policy if exists "Assigned students remove their pending submission PDFs" on storage.objects;
create policy "Assigned students remove their pending submission PDFs"
on storage.objects for delete to authenticated
using (
  bucket_id = 'submission-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and a.accepted_by = (select auth.uid())
      and a.status in ('accepted', 'revision_requested')
  )
);
