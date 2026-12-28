-- Rooms: people allocated to rooms in buildings.
-- Access: only users listed in private.members can read or write anything, so
-- a stranger who manages to sign up still sees nothing.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table private.members (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create function private.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.members where user_id = (select auth.uid())) $$;
revoke all on function private.is_member() from public;
grant execute on function private.is_member() to authenticated;

create table public.buildings (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 60),
  capacity    integer not null check (capacity between 1 and 100),
  created_at  timestamptz not null default now(),
  unique (building_id, name)
);

create table public.people (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 120),
  sex        text not null check (sex in ('F', 'M')),
  birth_date date check (birth_date > '1900-01-01'),
  age        integer check (age between 0 and 120),
  room_id    uuid references public.rooms (id) on delete set null,
  created_at timestamptz not null default now(),
  -- one or the other: with a birth date the age is computed
  check (birth_date is null or age is null)
);
create index people_room_id_idx on public.people (room_id);

-- Capacity rules live here so two phones filling the last bed cannot both win.
-- Both triggers serialize on the room's row lock.
create function private.check_room_has_place() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  places integer;
begin
  if new.room_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.room_id is not distinct from old.room_id then return new; end if;
  select capacity into places from public.rooms where id = new.room_id for update;
  if places is null then return new; end if; -- the foreign key reports it
  if (select count(*) from public.people where room_id = new.room_id and id <> new.id) >= places then
    raise exception 'ROOM_FULL' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger people_check_room before insert or update of room_id on public.people
  for each row execute function private.check_room_has_place();

create function private.check_capacity() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.capacity < (select count(*) from public.people where room_id = new.id) then
    raise exception 'CAPACITY_TOO_SMALL' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger rooms_check_capacity before update of capacity on public.rooms
  for each row execute function private.check_capacity();

-- Building + its rooms in one transaction.
create function public.create_building(p_name text, p_rooms integer, p_capacity integer) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  new_id uuid;
begin
  if p_rooms is null or p_rooms not between 0 and 300 then
    raise exception 'BAD_ROOM_COUNT' using errcode = 'P0001';
  end if;
  insert into public.buildings (name) values (btrim(p_name)) returning id into new_id;
  insert into public.rooms (building_id, name, capacity)
    select new_id, 'Camera ' || n, p_capacity from generate_series(1, p_rooms) n;
  return new_id;
end $$;
revoke all on function public.create_building(text, integer, integer) from public, anon;
grant execute on function public.create_building(text, integer, integer) to authenticated;

alter table public.buildings enable row level security;
alter table public.rooms     enable row level security;
alter table public.people    enable row level security;
alter table private.members  enable row level security;

create policy members on public.buildings for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
create policy members on public.rooms for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
create policy members on public.people for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));

revoke all on public.buildings, public.rooms, public.people from anon;
grant select, insert, update, delete on public.buildings, public.rooms, public.people to authenticated;

alter publication supabase_realtime add table public.buildings, public.rooms, public.people;
