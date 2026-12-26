alter table public.assignments
  add column if not exists branch text
    check (branch is null or branch in (
      'Computer Science & Engineering',
      'Information Technology',
      'Electronics & Communication',
      'Electrical Engineering',
      'Mechanical Engineering',
      'Civil Engineering',
      'Business / Management',
      'Commerce',
      'Arts / Humanities',
      'Science',
      'Other'
    )),
  add column if not exists semester smallint
    check (semester is null or semester between 1 and 8);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.assignments'::regclass
      and conname = 'assignments_branch_semester_pair'
  ) then
    alter table public.assignments
      add constraint assignments_branch_semester_pair
      check (
        (branch is null and semester is null)
        or (branch is not null and semester is not null)
      );
  end if;
end;
$$;

notify pgrst, 'reload schema';
