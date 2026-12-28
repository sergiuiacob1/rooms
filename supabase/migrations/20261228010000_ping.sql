-- Called by .github/workflows/keepalive.yml: a real query with no data in it, so the
-- free project does not pause for inactivity.
create function public.ping() returns integer
language sql stable set search_path = '' as $$ select 1 $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
