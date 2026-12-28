-- A new building can mix room types, so it takes the full list of rooms:
-- [{"name": "Dublă 1", "capacity": 2}, ...]. Still one transaction.
drop function public.create_building(text, integer, integer);
create function public.create_building(p_name text, p_rooms jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.buildings (name) values (btrim(p_name)) returning id into new_id;
  insert into public.rooms (building_id, name, capacity)
    select new_id, r.name, r.capacity from jsonb_to_recordset(p_rooms) r(name text, capacity integer);
  return new_id;
end $$;
revoke all on function public.create_building(text, jsonb) from public, anon;
grant execute on function public.create_building(text, jsonb) to authenticated;
