create table public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  role text,
  bio text,
  avatar_url text,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);

-- Not in the recorded migration: RLS was switched on out-of-band (the live table has it
-- enabled). Without this line a replay would create the table with policies that never
-- apply, leaving authors world-writable. Kept here so a rebuild matches production.
alter table public.authors enable row level security;

create policy "Authors are viewable by everyone"
  on public.authors for select
  using (true);

create policy "Only admins can insert authors"
  on public.authors for insert
  to authenticated
  with check (public.is_admin());

create policy "Only admins can update authors"
  on public.authors for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins can delete authors"
  on public.authors for delete
  to authenticated
  using (public.is_admin());

alter table public.blog_posts add column credited_author_id uuid references public.authors(id) on delete set null;
alter table public.materials add column credited_author_id uuid references public.authors(id) on delete set null;

create index blog_posts_credited_author_idx on public.blog_posts (credited_author_id);
create index materials_credited_author_idx on public.materials (credited_author_id);
