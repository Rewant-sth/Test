-- comments_guard_update() stops clients from writing to derived columns, but it ran against
-- the upvote counter too: comment_upvotes_after_change() performs its UPDATE under the
-- upvoting user's auth context, so for any non-admin the guard hit `new.upvotes := old.upvotes`
-- and threw the increment away. The row landed in comment_upvotes, the visible count never moved.
--
-- The counter trigger now announces itself with a transaction-local flag that the guard honours.
-- The flag is set with is_local = true, so it cannot outlive the surrounding transaction, and it
-- is cleared immediately after the UPDATE it guards.

create or replace function public.comment_upvotes_after_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform set_config('app.trusted_counter_update', 'on', true);

  if tg_op = 'INSERT' then
    update public.comments set upvotes = upvotes + 1 where id = new.comment_id;
    perform set_config('app.trusted_counter_update', 'off', true);
    return new;
  else
    update public.comments set upvotes = greatest(upvotes - 1, 0) where id = old.comment_id;
    perform set_config('app.trusted_counter_update', 'off', true);
    return old;
  end if;
end;
$function$;

create or replace function public.comments_guard_update()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  -- Set only by comment_upvotes_after_change(), and only across its own UPDATE. That
  -- statement touches nothing but `upvotes`, so the client-tampering checks below do not apply.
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
