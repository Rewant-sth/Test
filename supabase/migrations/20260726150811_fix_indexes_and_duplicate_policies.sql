-- Cover foreign keys with indexes
create index blog_posts_author_id_idx on public.blog_posts (author_id);
create index materials_created_by_idx on public.materials (created_by);

-- Replace "for all" admin policies (which duplicated the public SELECT policy)
-- with explicit insert/update/delete-only policies, so each table has exactly
-- one permissive SELECT policy.
drop policy "Only admins can manage exam categories" on public.exam_categories;
create policy "Only admins can insert exam categories"
  on public.exam_categories for insert
  to authenticated
  with check (public.is_admin());
create policy "Only admins can update exam categories"
  on public.exam_categories for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "Only admins can delete exam categories"
  on public.exam_categories for delete
  to authenticated
  using (public.is_admin());

drop policy "Only admins can manage subjects" on public.subjects;
create policy "Only admins can insert subjects"
  on public.subjects for insert
  to authenticated
  with check (public.is_admin());
create policy "Only admins can update subjects"
  on public.subjects for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "Only admins can delete subjects"
  on public.subjects for delete
  to authenticated
  using (public.is_admin());

drop policy "Only admins can manage blog posts" on public.blog_posts;
create policy "Only admins can insert blog posts"
  on public.blog_posts for insert
  to authenticated
  with check (public.is_admin());
create policy "Only admins can update blog posts"
  on public.blog_posts for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "Only admins can delete blog posts"
  on public.blog_posts for delete
  to authenticated
  using (public.is_admin());
