-- 'U' = unknown, for imported people. The app's form still requires F or M.
alter table public.people drop constraint people_sex_check;
alter table public.people add constraint people_sex_check check (sex in ('F', 'M', 'U'));
