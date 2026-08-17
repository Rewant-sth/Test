-- Paid stages: a roadmap can be free up to a point and paid beyond it.
--
-- There is no payment gateway in this app — paid events are settled by an admin marking a
-- registration paid by hand — so access is granted the same way: somebody pays however you
-- already collect money, and an admin grants them the roadmap. That is a deliberate v1,
-- not an oversight; wiring a gateway is its own project with merchant onboarding attached.
--
-- What is withheld is the detail, not the shape. A locked node keeps its title and its
-- place in the path, so a visitor can see what they would be buying and the roadmap still
-- works as an overview — and search engines still see the page.

alter table public.roadmaps
  -- Null means the whole roadmap is free. Otherwise stages at this position and after are
  -- paid. A position rather than a per-node flag because the promise to the reader is
  -- "free up to here", which is one fact about the roadmap, not twenty about its nodes.
  add column paid_from_position integer check (paid_from_position is null or paid_from_position >= 0),
  add column price numeric(10, 2) check (price is null or price >= 0),
  add column payment_instructions text;

create table public.roadmap_access (
  roadmap_id uuid not null references public.roadmaps(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  -- Free text for whatever the admin needs to remember: receipt number, eSewa reference,
  -- "paid at the front desk". The app never parses it.
  note text check (note is null or char_length(note) <= 300),
  granted_at timestamptz not null default now(),
  primary key (roadmap_id, user_id)
);

create index roadmap_access_user_idx on public.roadmap_access (user_id);

alter table public.roadmap_access enable row level security;

-- A reader may see their own access and nothing about anybody else's.
create policy "Users can see their own access"
  on public.roadmap_access for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "Only admins can grant access"
  on public.roadmap_access for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

/**
 * Which stage a node belongs to. A stage answers with its own position; a topic answers
 * with its parent's, because a topic is locked by the stage it hangs from rather than by
 * where it sits within that stage.
 *
 * SECURITY DEFINER so the resource policy below can follow the parent link without the
 * caller needing to be able to read the parent row itself.
 */
create or replace function public.roadmap_stage_position(p_node_id uuid)
returns integer
language sql
security definer
stable
set search_path = ''
as $function$
  select coalesce(parent.position, node.position)
  from public.roadmap_nodes node
  left join public.roadmap_nodes parent on parent.id = node.parent_id
  where node.id = p_node_id;
$function$;

revoke all on function public.roadmap_stage_position(uuid) from public, anon;
grant execute on function public.roadmap_stage_position(uuid) to authenticated, anon;

create or replace function public.has_roadmap_access(p_roadmap_id uuid)
returns boolean
language sql
security invoker
stable
set search_path = ''
as $function$
  select public.is_admin() or exists (
    select 1 from public.roadmap_access a
    where a.roadmap_id = p_roadmap_id and a.user_id = (select auth.uid())
  );
$function$;

-- Resources are the thing being sold, so the lock lives here rather than in the rendering.
-- The publishable key is in every visitor's browser: a check that only happened in the page
-- would leave the links one direct PostgREST query away.
drop policy "Resources follow their node" on public.roadmap_resources;

create policy "Resources follow their node, and paid stages need access"
  on public.roadmap_resources for select
  to authenticated, anon
  using (
    exists (
      select 1
      from public.roadmap_nodes n
      join public.roadmaps r on r.id = n.roadmap_id
      where n.id = node_id
        and (r.status <> 'draft' or public.is_admin())
        and (
          r.paid_from_position is null
          or public.roadmap_stage_position(n.id) < r.paid_from_position
          or public.has_roadmap_access(r.id)
        )
    )
  );

/**
 * Granting by email, the same shape as admin_grant_role_by_email(): an admin thinks in
 * addresses, and profiles carries none — they live in auth.users, which RLS keeps out of
 * reach. Returns what happened so the panel can say something useful.
 */
create or replace function public.admin_grant_roadmap_access(
  p_roadmap_id uuid,
  p_email text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text := lower(btrim(p_email));
  v_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  select id into v_user_id from auth.users where lower(email) = v_email;

  if v_user_id is null then
    -- Sign-in is Google OAuth only, so there is no account to create on their behalf. The
    -- admin needs to know the person has to sign in once before they can be granted.
    return 'no_account';
  end if;

  insert into public.roadmap_access (roadmap_id, user_id, granted_by, note)
  values (p_roadmap_id, v_user_id, (select auth.uid()), p_note)
  on conflict (roadmap_id, user_id)
    do update set note = excluded.note, granted_by = excluded.granted_by, granted_at = now();

  return 'granted';
end;
$function$;

revoke all on function public.admin_grant_roadmap_access(uuid, text, text) from public, anon;
grant execute on function public.admin_grant_roadmap_access(uuid, text, text) to authenticated;

/** The access list for one roadmap, with the addresses an admin needs to read it by. */
create or replace function public.admin_roadmap_access_list(p_roadmap_id uuid)
returns table (
  user_id uuid,
  email text,
  display_name text,
  note text,
  granted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  return query
    select a.user_id, u.email::text, p.display_name, a.note, a.granted_at
    from public.roadmap_access a
    join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    where a.roadmap_id = p_roadmap_id
    order by a.granted_at desc;
end;
$function$;

revoke all on function public.admin_roadmap_access_list(uuid) from public, anon;
grant execute on function public.admin_roadmap_access_list(uuid) to authenticated;
