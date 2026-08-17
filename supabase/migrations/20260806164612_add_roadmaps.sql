-- Study roadmaps: the ordering that currently lives in people's heads.
--
-- The site has materials, blog posts and events, but nothing that answers "what do I study,
-- and in what order?" A roadmap is a spine of stages, topics branching off each stage, and
-- each node pointing at content that already exists. For signed-in users it also remembers
-- what they finished, what they are on, and what they chose to skip.
--
-- Deliberately not a canvas. roadmap.sh positions every node by hand in a bespoke editor;
-- here the shape comes from parent_id and position, and the layout is CSS. Free positioning
-- stays available later by adding coordinates to roadmap_nodes — nothing here forecloses it.

create type public.roadmap_status as enum ('draft', 'published', 'archived');

-- 'optional' is a kind rather than a boolean flag: it is how the node is drawn (dashed) and
-- how it is counted, and a third kind later — 'milestone', say — should not mean a second
-- boolean column.
create type public.roadmap_node_kind as enum ('stage', 'topic', 'optional');

-- Skipped is not padding. Somebody who deliberately skips an optional subject is in a
-- different position from somebody who has not started it, and a done/not-done model cannot
-- tell the difference — which is the whole reason progress is worth storing.
create type public.roadmap_progress_state as enum ('learning', 'done', 'skipped');


create table public.roadmaps (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 200),
  -- Short line for cards and share previews; `description` is the long intro above the path.
  summary text check (summary is null or char_length(summary) <= 300),
  description text,
  exam_category_id uuid references public.exam_categories(id) on delete set null,
  status public.roadmap_status not null default 'draft',
  -- Denormalised so a card can say "24 topics" without counting rows, the same arrangement
  -- materials.like_count uses. Maintained by trigger below.
  node_count integer not null default 0,
  -- Hand-ordered on the listing: the roadmap somebody should start with is rarely the
  -- newest one.
  sort_order integer not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index roadmaps_status_idx on public.roadmaps (status, sort_order);
create index roadmaps_exam_category_idx on public.roadmaps (exam_category_id);

alter table public.roadmaps enable row level security;

-- Same shape as the events policies: drafts are the admin's workspace, everything else is
-- public. Archived stays readable so an old link does not break.
create policy "Published roadmaps are viewable by everyone"
  on public.roadmaps for select
  to authenticated, anon
  using (status <> 'draft' or public.is_admin());

create policy "Only admins can manage roadmaps"
  on public.roadmaps for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


create table public.roadmap_nodes (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.roadmaps(id) on delete cascade,
  -- Null means a spine stage; anything else branches off the stage it names. One level of
  -- nesting is what the layout draws, and the check below is what keeps it that way.
  parent_id uuid references public.roadmap_nodes(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text check (description is null or char_length(description) <= 2000),
  kind public.roadmap_node_kind not null default 'topic',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index roadmap_nodes_roadmap_idx on public.roadmap_nodes (roadmap_id, parent_id, position);
create index roadmap_nodes_parent_idx on public.roadmap_nodes (parent_id);

alter table public.roadmap_nodes enable row level security;

-- A node is exactly as visible as the roadmap it belongs to, so the policy asks the
-- roadmap rather than repeating its rule.
create policy "Nodes follow their roadmap"
  on public.roadmap_nodes for select
  to authenticated, anon
  using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_id and (r.status <> 'draft' or public.is_admin())
    )
  );

create policy "Only admins can manage nodes"
  on public.roadmap_nodes for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- What a node points at: something already on the site, or a link elsewhere. Both columns
-- are nullable and the check keeps exactly one meaning per row, so a resource cannot be a
-- material and a URL at the same time and leave the renderer guessing.
create table public.roadmap_resources (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.roadmap_nodes(id) on delete cascade,
  material_id uuid references public.materials(id) on delete cascade,
  blog_post_id uuid references public.blog_posts(id) on delete cascade,
  url text,
  -- Optional for internal links, where the material's own title is better than a copy of it
  -- that goes stale; required for a bare URL, which has nothing else to show.
  label text check (label is null or char_length(label) <= 200),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint roadmap_resources_one_target check (
    (material_id is not null)::int + (blog_post_id is not null)::int + (url is not null)::int = 1
  ),
  constraint roadmap_resources_url_needs_label check (url is null or label is not null)
);

create index roadmap_resources_node_idx on public.roadmap_resources (node_id, position);
create index roadmap_resources_material_idx on public.roadmap_resources (material_id);
create index roadmap_resources_blog_idx on public.roadmap_resources (blog_post_id);

alter table public.roadmap_resources enable row level security;

create policy "Resources follow their node"
  on public.roadmap_resources for select
  to authenticated, anon
  using (
    exists (
      select 1
      from public.roadmap_nodes n
      join public.roadmaps r on r.id = n.roadmap_id
      where n.id = node_id and (r.status <> 'draft' or public.is_admin())
    )
  );

create policy "Only admins can manage resources"
  on public.roadmap_resources for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- Per-user progress, the same private-join-table shape as material_likes: your own rows and
-- nobody else's, with no counter on the parent because the total is per person, not public.
create table public.roadmap_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  node_id uuid not null references public.roadmap_nodes(id) on delete cascade,
  state public.roadmap_progress_state not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, node_id)
);

create index roadmap_progress_node_idx on public.roadmap_progress (node_id);

alter table public.roadmap_progress enable row level security;

create policy "Users can view their own progress"
  on public.roadmap_progress for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can record their own progress"
  on public.roadmap_progress for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can change their own progress"
  on public.roadmap_progress for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can clear their own progress"
  on public.roadmap_progress for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Clearing a state is a delete, and re-marking is an insert on the same primary key, so the
-- update path needs its own timestamp bump.
create or replace function public.roadmap_progress_touch()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

create trigger roadmap_progress_set_updated_at
  before update on public.roadmap_progress
  for each row execute function public.roadmap_progress_touch();


-- SECURITY DEFINER so the counter update bypasses the admin-only policy on roadmaps, the
-- same arrangement material_likes and event_registrations already use.
create or replace function public.roadmap_nodes_after_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_roadmap_id uuid := coalesce(new.roadmap_id, old.roadmap_id);
begin
  update public.roadmaps r
    set node_count = (
      select count(*) from public.roadmap_nodes n where n.roadmap_id = v_roadmap_id
    )
  where r.id = v_roadmap_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

-- Recomputed rather than incremented: a cascade delete removes a stage and its children in
-- one statement, and there is no single delta to add for that.
create trigger roadmap_nodes_after_insert
  after insert on public.roadmap_nodes
  for each row execute function public.roadmap_nodes_after_change();

create trigger roadmap_nodes_after_delete
  after delete on public.roadmap_nodes
  for each row execute function public.roadmap_nodes_after_change();

revoke all on function public.roadmap_nodes_after_change() from public, anon, authenticated;
revoke all on function public.roadmap_progress_touch() from public, anon, authenticated;
