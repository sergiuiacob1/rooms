-- An allocation ("trip") owns its own people and buildings, so the app is reusable.
create table public.trips (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);
alter table public.trips enable row level security;
create policy members on public.trips for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
revoke all on public.trips from anon;
grant select, insert, update, delete on public.trips to authenticated;
alter publication supabase_realtime add table public.trips;

alter table public.buildings add column trip_id uuid references public.trips (id) on delete cascade;
alter table public.people    add column trip_id uuid references public.trips (id) on delete cascade;

-- Existing rows move into a first allocation, to be renamed in the app.
insert into public.trips (name)
  select 'Alocare 1' where exists (select 1 from public.buildings) or exists (select 1 from public.people);
update public.buildings set trip_id = (select id from public.trips);
update public.people    set trip_id = (select id from public.trips);

alter table public.buildings alter column trip_id set not null;
alter table public.people    alter column trip_id set not null;
create index buildings_trip_id_idx on public.buildings (trip_id);
create index people_trip_id_idx on public.people (trip_id);

-- Nothing moves between allocations: trip_id and building_id are set once.
revoke update on public.buildings, public.rooms, public.people from authenticated;
grant update (name) on public.buildings to authenticated;
grant update (name, capacity) on public.rooms to authenticated;
grant update (name, sex, birth_date, age, room_id) on public.people to authenticated;

create or replace function private.check_room_has_place() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  places integer;
begin
  if new.room_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.room_id is not distinct from old.room_id then return new; end if;
  select capacity into places from public.rooms where id = new.room_id for update;
  if places is null then return new; end if; -- the foreign key reports it
  if not exists (
    select 1 from public.rooms r join public.buildings b on b.id = r.building_id
    where r.id = new.room_id and b.trip_id = new.trip_id
  ) then
    raise exception 'WRONG_TRIP' using errcode = 'P0001';
  end if;
  if (select count(*) from public.people where room_id = new.room_id and id <> new.id) >= places then
    raise exception 'ROOM_FULL' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop function public.create_building(text, jsonb);
create function public.create_building(p_trip uuid, p_name text, p_rooms jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.buildings (trip_id, name) values (p_trip, btrim(p_name)) returning id into new_id;
  insert into public.rooms (building_id, name, capacity)
    select new_id, r.name, r.capacity from jsonb_to_recordset(p_rooms) r(name text, capacity integer);
  return new_id;
end $$;
revoke all on function public.create_building(uuid, text, jsonb) from public, anon;
grant execute on function public.create_building(uuid, text, jsonb) to authenticated;
