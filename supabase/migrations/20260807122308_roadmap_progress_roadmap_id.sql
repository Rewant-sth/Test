-- Fewer round trips, and room to grow.
--
-- The roadmap pages are not slow because of the database — the node query plans at 0.26ms.
-- They are slow because the page makes a chain of sequential calls to it, and every link in
-- that chain costs a network round trip between the function and Postgres. The fix is to
-- remove the dependencies that force the ordering.
--
-- The one that matters: reading a reader's progress needed the node ids first, so it could
-- not start until the content query had come back. Carrying roadmap_id on the progress row
-- breaks that link — progress, content and entitlement can then all be asked for at once.
-- It also turns the listing page's "how far through each roadmap am I" from a join across
-- every progress row the reader owns into one indexed lookup.

alter table public.roadmap_progress
  add column roadmap_id uuid references public.roadmaps(id) on delete cascade;

update public.roadmap_progress p
  set roadmap_id = n.roadmap_id
  from public.roadmap_nodes n
  where n.id = p.node_id and p.roadmap_id is null;

alter table public.roadmap_progress alter column roadmap_id set not null;

-- Serves both "my progress on this roadmap" and the listing summary below.
create index roadmap_progress_user_roadmap_idx
  on public.roadmap_progress (user_id, roadmap_id);

-- Derived, never accepted from the request. These rows are written straight from the
-- browser, so a client that could choose roadmap_id could file progress against a roadmap
-- it is not on — and then read it back through a policy that only checks user_id.
create or replace function public.roadmap_progress_set_roadmap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  select n.roadmap_id into new.roadmap_id
  from public.roadmap_nodes n
  where n.id = new.node_id;

  if new.roadmap_id is null then
    raise exception 'Node not found';
  end if;

  return new;
end;
$function$;

create trigger roadmap_progress_fill_roadmap
  before insert or update of node_id on public.roadmap_progress
  for each row execute function public.roadmap_progress_set_roadmap();

revoke all on function public.roadmap_progress_set_roadmap() from public, anon, authenticated;

/**
 * How far the caller is through every roadmap they have touched, in one indexed read.
 *
 * The listing page used to fetch every progress row the reader owned, join each back to its
 * node to discover the roadmap, and count in JavaScript — work that grew with how much the
 * reader had studied. This grows with the number of roadmaps they have started instead.
 *
 * "Settled" counts done and skipped together, matching summariseProgress(): somebody who
 * decided an optional topic is not for them has finished deciding about it.
 */
create or replace function public.my_roadmap_progress()
returns table (roadmap_id uuid, settled integer, done integer, learning integer, skipped integer)
language sql
security invoker
stable
set search_path = ''
as $function$
  select
    p.roadmap_id,
    count(*) filter (where p.state in ('done', 'skipped'))::integer,
    count(*) filter (where p.state = 'done')::integer,
    count(*) filter (where p.state = 'learning')::integer,
    count(*) filter (where p.state = 'skipped')::integer
  from public.roadmap_progress p
  where p.user_id = (select auth.uid())
  group by p.roadmap_id;
$function$;

revoke all on function public.my_roadmap_progress() from public, anon;
grant execute on function public.my_roadmap_progress() to authenticated;
