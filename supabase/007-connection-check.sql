-- A minimal external connection check. No inventory reads, writes or login required.
-- Apply once. CREATE (not REPLACE) deliberately refuses an existing function.
begin;

create function public.warehouse_connection_check() returns boolean
language sql stable security invoker set search_path = '' as $$
  select true;
$$;
revoke all on function public.warehouse_connection_check() from public, anon, authenticated;
grant execute on function public.warehouse_connection_check() to anon, authenticated;
comment on function public.warehouse_connection_check() is
  'Connectivity check only: returns true; never accesses inventory, history or accounts.';

notify pgrst, 'reload schema';
commit;
