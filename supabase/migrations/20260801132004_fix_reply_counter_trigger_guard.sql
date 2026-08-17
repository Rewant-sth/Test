-- The guard on `comments` UPDATE rejects any edit to a row the caller does not own.
-- The reply/soft-delete counter triggers update the *parent* comment, which is usually
-- somebody else's row, so replying to another user's comment failed with
-- "Not allowed to edit this comment". Wrap those counter updates in the same
-- `app.trusted_counter_update` flag comment_upvotes_after_change() already uses:
-- the guard returns early for it, so the counter lands without the ownership check.
-- The flag is transaction-local and is cleared immediately after each update.

create or replace function public.comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.parent_id is not null then
    perform set_config('app.trusted_counter_update', 'on', true);
    update public.comments set reply_count = reply_count + 1 where id = new.parent_id;
    perform set_config('app.trusted_counter_update', 'off', true);
  end if;

  if new.target_type = 'material' then
    update public.materials set comment_count = comment_count + 1 where id = new.target_id;
  else
    update public.blog_posts set comment_count = comment_count + 1 where id = new.target_id;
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
  end if;
  return new;
end;
$function$;
