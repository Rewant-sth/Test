-- Roles and helper
create type public.user_role as enum ('admin', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'user',
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select
  to authenticated, anon
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.is_admin()
returns boolean
language sql
security invoker
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Prevent a user from escalating their own role via the "update own profile" policy above.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.role <> old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end;
$$;

create trigger enforce_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- Auto-create a profile row when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data->>'display_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Taxonomy
create table public.exam_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

alter table public.exam_categories enable row level security;

create policy "Exam categories are viewable by everyone"
  on public.exam_categories for select
  to authenticated, anon
  using (true);

create policy "Only admins can manage exam categories"
  on public.exam_categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  exam_category_id uuid not null references public.exam_categories(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create index subjects_exam_category_id_idx on public.subjects (exam_category_id);

alter table public.subjects enable row level security;

create policy "Subjects are viewable by everyone"
  on public.subjects for select
  to authenticated, anon
  using (true);

create policy "Only admins can manage subjects"
  on public.subjects for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Materials
create type public.material_type as enum ('pdf', 'notes', 'link', 'video_link');
create type public.material_status as enum ('published', 'archived');

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  subject_id uuid references public.subjects(id) on delete set null,
  exam_category_id uuid references public.exam_categories(id) on delete set null,
  material_type public.material_type not null,
  storage_path text,
  external_url text,
  content_text text,
  year_applicable int,
  is_paid boolean not null default false,
  price numeric(10, 2),
  status public.material_status not null default 'published',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index materials_subject_id_idx on public.materials (subject_id);
create index materials_exam_category_id_idx on public.materials (exam_category_id);
create index materials_status_idx on public.materials (status);

alter table public.materials enable row level security;

create policy "Published materials are viewable by everyone"
  on public.materials for select
  to authenticated, anon
  using (status = 'published' or public.is_admin());

create policy "Only admins can manage materials"
  on public.materials for insert
  to authenticated
  with check (public.is_admin());

create policy "Only admins can update materials"
  on public.materials for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins can delete materials"
  on public.materials for delete
  to authenticated
  using (public.is_admin());

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger materials_set_updated_at
  before update on public.materials
  for each row execute function public.set_updated_at();

-- Blog
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  body text not null,
  author_id uuid not null references public.profiles(id),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index blog_posts_published_at_idx on public.blog_posts (published_at);

alter table public.blog_posts enable row level security;

create policy "Published blog posts are viewable by everyone"
  on public.blog_posts for select
  to authenticated, anon
  using (published_at is not null or public.is_admin());

create policy "Only admins can manage blog posts"
  on public.blog_posts for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
