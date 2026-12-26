alter table public.assignments
  alter column academic_level drop not null,
  alter column academic_level drop default;

drop policy if exists "Assignment participants read assignment PDFs" on storage.objects;
create policy "Authenticated users read available assignment PDFs"
on storage.objects for select to authenticated
using (
  bucket_id = 'assignment-files'
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[2]
      and (
        a.status = 'available'
        or a.user_id = (select auth.uid())
        or a.accepted_by = (select auth.uid())
      )
  )
);
