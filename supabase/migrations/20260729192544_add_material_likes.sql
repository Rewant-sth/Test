-- Likes on materials, mirroring the existing comment_upvotes design:
-- a join table for "who liked what" plus a denormalised counter on the parent row,
-- kept in sync by a SECURITY DEFINER trigger so it bypasses the admin-only UPDATE policy.

alter table public.materials
  add column if not exists like_count integer not null default 0;

create table if not exists public.material_likes (
  material_id uuid not null references public.materials(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (material_id, user_id)
);

create index if not exists material_likes_user_idx
  on public.material_likes using btree (user_id);

-- Supports the "top materials" ordering on the homepage.
create index if not exists materials_like_count_idx
  on public.materials using btree (like_count desc);

alter table public.material_likes enable row level security;

-- Only your own like rows are readable; the public total lives in materials.like_count.
create policy "Users can view their own material likes"
  on public.material_likes for select to authenticated
  using ((user_id = (select auth.uid())) or is_admin());

create policy "Users can like materials"
  on public.material_likes for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can remove their own material like"
  on public.material_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.material_likes_after_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    update public.materials set like_count = like_count + 1 where id = new.material_id;
    return new;
  else
    update public.materials set like_count = greatest(like_count - 1, 0) where id = old.material_id;
    return old;
  end if;
end;
$function$;

create trigger material_likes_after_insert
  after insert on public.material_likes
  for each row execute function public.material_likes_after_change();

create trigger material_likes_after_delete
  after delete on public.material_likes
  for each row execute function public.material_likes_after_change();
