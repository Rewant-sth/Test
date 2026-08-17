-- Enum types
create type public.comment_target_type as enum ('material', 'blog_post');
create type public.comment_type as enum ('general', 'question', 'resource_suggestion');

-- Denormalized counters on target tables
alter table public.materials add column comment_count integer not null default 0;
alter table public.blog_posts add column comment_count integer not null default 0;

-- Comments table
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  target_type public.comment_target_type not null,
  target_id uuid not null,
  parent_id uuid references public.comments(id) on delete cascade,
  depth smallint not null default 0,
  author_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 5000),
  comment_type public.comment_type not null default 'general',
  is_accepted_answer boolean not null default false,
  upvotes integer not null default 0,
  reply_count integer not null default 0,
  deleted_at timestamptz,
  client_ref_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index comments_target_idx on public.comments (target_type, target_id, parent_id, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_author_idx on public.comments (author_id, created_at);

-- Flags (moderation reports)
create table public.comment_flags (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id),
  reason text not null check (char_length(reason) between 1 and 500),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

create index comment_flags_unresolved_idx on public.comment_flags (created_at) where resolved_at is null;

-- Upvotes (one per user per comment)
create table public.comment_upvotes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

-- updated_at maintenance
create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- Depth cap (3 levels: 0,1,2) + compute depth from parent, validate target exists
create or replace function public.comments_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_depth smallint;
  parent_target_type public.comment_target_type;
  parent_target_id uuid;
  recent_count integer;
  target_exists boolean;
begin
  if new.parent_id is not null then
    select depth, target_type, target_id into parent_depth, parent_target_type, parent_target_id
    from public.comments where id = new.parent_id and deleted_at is null;

    if parent_depth is null then
      raise exception 'Parent comment not found';
    end if;
    if parent_depth >= 2 then
      raise exception 'Maximum reply depth reached';
    end if;
    if parent_target_type <> new.target_type or parent_target_id <> new.target_id then
      raise exception 'Reply target must match parent target';
    end if;
    new.depth := parent_depth + 1;
  else
    new.depth := 0;
  end if;

  if new.target_type = 'material' then
    select exists(select 1 from public.materials where id = new.target_id and status = 'published') into target_exists;
  else
    select exists(select 1 from public.blog_posts where id = new.target_id and published_at is not null) into target_exists;
  end if;
  if not target_exists and not public.is_admin() then
    raise exception 'Target not found or not published';
  end if;

  -- basic rate limit: max 8 comments per user per minute
  if (select auth.uid()) is not null then
    select count(*) into recent_count from public.comments
    where author_id = (select auth.uid()) and created_at > now() - interval '1 minute';
    if recent_count >= 8 then
      raise exception 'You are commenting too fast. Please slow down.';
    end if;
  end if;

  return new;
end;
$$;

create trigger comments_before_insert_trigger
  before insert on public.comments
  for each row execute function public.comments_before_insert();

-- Counters: increment on insert
create or replace function public.comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    update public.comments set reply_count = reply_count + 1 where id = new.parent_id;
  end if;

  if new.target_type = 'material' then
    update public.materials set comment_count = comment_count + 1 where id = new.target_id;
  else
    update public.blog_posts set comment_count = comment_count + 1 where id = new.target_id;
  end if;

  return new;
end;
$$;

create trigger comments_after_insert_trigger
  after insert on public.comments
  for each row execute function public.comments_after_insert();

-- Counters: decrement on soft delete (only fires the first time deleted_at is set)
create or replace function public.comments_after_soft_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    if new.parent_id is not null then
      update public.comments set reply_count = greatest(reply_count - 1, 0) where id = new.parent_id;
    end if;
    if new.target_type = 'material' then
      update public.materials set comment_count = greatest(comment_count - 1, 0) where id = new.target_id;
    else
      update public.blog_posts set comment_count = greatest(comment_count - 1, 0) where id = new.target_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger comments_after_soft_delete_trigger
  after update on public.comments
  for each row execute function public.comments_after_soft_delete();

-- Guard: only author (body/deleted_at) or admin may update; immutable columns protected
create or replace function public.comments_guard_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    new.target_type := old.target_type;
    new.target_id := old.target_id;
    new.parent_id := old.parent_id;
    new.author_id := old.author_id;
    new.comment_type := old.comment_type;
    new.depth := old.depth;
    new.is_accepted_answer := old.is_accepted_answer;
    new.upvotes := old.upvotes;
    new.reply_count := old.reply_count;

    if old.author_id <> (select auth.uid()) then
      raise exception 'Not allowed to edit this comment';
    end if;
    if old.deleted_at is not null then
      raise exception 'Comment already deleted';
    end if;
  end if;
  return new;
end;
$$;

create trigger comments_guard_update_trigger
  before update on public.comments
  for each row execute function public.comments_guard_update();

-- Upvote counter maintenance
create or replace function public.comment_upvotes_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.comments set upvotes = upvotes + 1 where id = new.comment_id;
    return new;
  else
    update public.comments set upvotes = greatest(upvotes - 1, 0) where id = old.comment_id;
    return old;
  end if;
end;
$$;

create trigger comment_upvotes_after_insert
  after insert on public.comment_upvotes
  for each row execute function public.comment_upvotes_after_change();

create trigger comment_upvotes_after_delete
  after delete on public.comment_upvotes
  for each row execute function public.comment_upvotes_after_change();

-- RLS: comments
create policy "Comments are viewable by everyone"
  on public.comments for select
  using (true);

create policy "Authenticated users can insert comments"
  on public.comments for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Author or admin can update comments"
  on public.comments for update
  to authenticated
  using (author_id = (select auth.uid()) or public.is_admin())
  with check (author_id = (select auth.uid()) or public.is_admin());

create policy "Only admins can hard delete comments"
  on public.comments for delete
  to authenticated
  using (public.is_admin());

-- RLS: comment_flags
create policy "Reporter or admin can view flags"
  on public.comment_flags for select
  to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

create policy "Authenticated users can flag comments"
  on public.comment_flags for insert
  to authenticated
  with check (reporter_id = (select auth.uid()));

create policy "Only admins can resolve flags"
  on public.comment_flags for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins can delete flags"
  on public.comment_flags for delete
  to authenticated
  using (public.is_admin());

-- RLS: comment_upvotes
create policy "Users can view their own upvotes"
  on public.comment_upvotes for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users can upvote comments"
  on public.comment_upvotes for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can remove their own upvote"
  on public.comment_upvotes for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Realtime
alter publication supabase_realtime add table public.comments;
