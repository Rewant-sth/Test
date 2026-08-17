-- Deleting a comment now takes its replies with it. Previously only the one row was
-- marked deleted and the replies were re-parented onto the nearest surviving ancestor,
-- which left answers stranded under a question nobody could read any more.
--
-- This has to live in the database rather than the client: the replies usually belong to
-- other people, so a client-side loop would be both bypassable and blocked by RLS.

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

  -- Set only by comments_after_soft_delete() while it walks down a thread. The rows it
  -- touches belong to other people by definition, which is exactly what the ownership
  -- check below would refuse.
  if coalesce(current_setting('app.cascade_delete', true), 'off') = 'on' then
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

create or replace function public.comments_after_soft_delete()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    if new.parent_id is not null then
      perform set_config('app.trusted_counter_update', 'on', true);
      update public.comments set reply_count = greatest(reply_count - 1, 0) where id = new.parent_id;
      perform set_config('app.trusted_counter_update', 'off', true);
    end if;
    if new.target_type = 'material' then
      update public.materials set comment_count = greatest(comment_count - 1, 0) where id = new.target_id;
    else
      update public.blog_posts set comment_count = greatest(comment_count - 1, 0) where id = new.target_id;
    end if;

    -- Direct children only: each one re-enters this trigger and takes its own children,
    -- so the whole subtree goes. Depth is capped at three by comments_before_insert(),
    -- so the recursion is bounded.
    perform set_config('app.cascade_delete', 'on', true);
    update public.comments
      set deleted_at = new.deleted_at
      where parent_id = new.id and deleted_at is null;
    perform set_config('app.cascade_delete', 'off', true);
  end if;
  return new;
end;
$function$;
