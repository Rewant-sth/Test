-- 1. Comments can carry one image.
alter table public.comments add column if not exists image_url text;

comment on column public.comments.image_url is 'Public URL of an image in the comment-images bucket. Downscaled client-side before upload.';

-- 2. Bucket for those images. Public read like the other buckets; unlike them, any signed-in
--    user may upload, so writes are penned into a folder named after their own uid.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comment-images', 'comment-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Signed-in users can upload comment images" on storage.objects;
create policy "Signed-in users can upload comment images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comment-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own comment images" on storage.objects;
create policy "Users can delete their own comment images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'comment-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

-- 3. A resource suggestion is a link and nothing else, and an image_url may only ever point
--    at our own bucket — otherwise the field is an open redirect / tracking-pixel host.
create or replace function public.comments_before_insert()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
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

  if new.comment_type = 'resource_suggestion' then
    if new.image_url is not null then
      raise exception 'A resource suggestion is a link only — remove the image.';
    end if;
    if btrim(new.body) !~ '^https?://\S+$' then
      raise exception 'A resource suggestion must be a single link starting with http:// or https://';
    end if;
    new.body := btrim(new.body);
  end if;

  if new.image_url is not null
     and new.image_url not like 'https://jhhfrffysphjdztoqoii.supabase.co/storage/v1/object/public/comment-images/%' then
    raise exception 'Comment images must be uploaded through the composer';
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
$function$;

-- 4. image_url joins the list of columns a non-admin cannot rewrite after the fact.
create or replace function public.comments_guard_update()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  -- Set only by the counter triggers, and only across their own UPDATE. Those statements
  -- touch nothing but a counter, so the client-tampering checks below do not apply.
  if coalesce(current_setting('app.trusted_counter_update', true), 'off') = 'on' then
    return new;
  end if;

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
    new.image_url := old.image_url;

    if old.author_id <> (select auth.uid()) then
      raise exception 'Not allowed to edit this comment';
    end if;
    if old.deleted_at is not null then
      raise exception 'Comment already deleted';
    end if;
  end if;

  return new;
end;
$function$;
