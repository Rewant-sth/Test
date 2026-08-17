insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials',
  'materials',
  true,
  52428800, -- 50MB
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
);

create policy "Admins can upload material files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'materials' and public.is_admin());

create policy "Admins can update material files"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'materials' and public.is_admin())
  with check (bucket_id = 'materials' and public.is_admin());

create policy "Admins can delete material files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'materials' and public.is_admin());

create policy "Material files are publicly readable"
  on storage.objects for select
  to public
  using (bucket_id = 'materials');
