-- The previous version blocked ALL role changes when auth.uid() has no
-- resolvable admin profile — including direct SQL/service-role actions
-- (e.g. the SQL editor, execute_sql), since auth.uid() is null outside an
-- authenticated PostgREST request. Only enforce the anti-escalation check
-- when there's an actual authenticated end-user request context.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.role <> old.role and (select auth.uid()) is not null and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end;
$$;
