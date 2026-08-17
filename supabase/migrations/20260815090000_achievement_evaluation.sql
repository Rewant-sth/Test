-- Award achievements, and say so.
--
-- Until now `achievement_unlocks` had a table, a page and eight definitions, and nothing that
-- ever wrote a row — so every player saw "0 of 8 earned" no matter what they did. With the
-- badges now drawn and published at /badges that gap is the difference between a feature and
-- a decoration, so this is the writer.
--
-- Everything is recomputed from data already stored rather than incremented as it happens.
-- That costs a few aggregates per answer and buys the property that matters: a counter cannot
-- drift out of step with the attempts it claims to count, and re-running this can only ever
-- add the unlocks that were already true.

-- Which of the eight the player currently satisfies. Pure — it writes nothing — so it can also
-- be called to check without awarding.
create or replace function public.achievements_earned(p_user uuid)
returns table(code text)
language sql
stable
security definer
set search_path to ''
as $$
  with totals as (
    select
      coalesce(sum(solved), 0)::integer as solved,
      coalesce(max(rating), 0)::double precision as best_rating,
      coalesce(max(solved), 0)::integer as best_bank_solved
    from public.quiz_ratings
    where user_id = p_user
  ),
  -- Days are Asia/Kathmandu, not UTC. A boundary at 05:45 local would break a streak somebody
  -- had actually kept, which is the one bug a streak feature cannot survive.
  days as (
    select distinct (answered_at at time zone 'Asia/Kathmandu')::date as day
    from public.quiz_attempts
    where user_id = p_user and answered_at is not null
  ),
  -- Consecutive days collapse to a constant when you subtract their row number, so the size of
  -- the largest such group is the longest run the player has ever put together.
  runs as (
    select count(*)::integer as length
    from (
      select day, day - (row_number() over (order by day))::integer as grp
      from days
    ) marked
    group by grp
  )
  select 'first_steps' from totals where solved >= 10
  union all
  select 'century' from totals where solved >= 100
  union all
  select 'week_streak' where (select coalesce(max(length), 0) from runs) >= 7
  union all
  -- Accuracy is judged per bank rather than lifetime: 90% across a mix of banks can be reached
  -- by carrying a hard one with an easy one, which is not what the badge claims.
  select 'sharpshooter'
  where exists (
    select 1 from public.quiz_ratings
    where user_id = p_user and solved >= 20 and correct::double precision / solved >= 0.9
  )
  union all
  select 'giant_killer'
  where exists (
    select 1 from public.quiz_attempts
    where user_id = p_user
      and is_correct
      and question_rating_before - user_rating_before >= 300
  )
  union all
  -- Cleared means the deck existed and is now empty of anything due — not that there was never
  -- a deck. Somebody who has saved no cards has not cleared them.
  select 'deck_cleared'
  where exists (select 1 from public.flashcards where user_id = p_user)
    and not exists (
      select 1 from public.flashcards where user_id = p_user and due_at <= now()
    )
  union all
  select 'placed' from totals where best_bank_solved >= 20
  union all
  select 'exam_ready' from totals where best_rating >= 1350;
$$;

-- Record anything newly true, and raise a notification for it.
--
-- The insert is `on conflict do nothing`, so `unlocked_at` keeps the moment it was first
-- earned however often this runs. That is deliberate: it is the one fact about an achievement
-- that cannot be recovered afterwards, and a badge whose date moved every time you played
-- would be worthless as a record.
create or replace function public.achievements_evaluate(p_user uuid)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  awarded integer := 0;
begin
  if p_user is null then
    return 0;
  end if;

  with fresh as (
    insert into public.achievement_unlocks (user_id, code)
    select p_user, e.code from public.achievements_earned(p_user) e
    on conflict (user_id, code) do nothing
    returning code
  ),
  told as (
    -- The notification is raised in the same statement that awards the badge, so the two
    -- cannot come apart: there is no unlock without its notification, and no notification for
    -- an unlock that did not happen.
    insert into public.notifications (user_id, kind, title, body, href)
    select p_user, 'achievement', 'Achievement unlocked', f.code, '/arena/achievements'
    from fresh f
    returning 1
  )
  select count(*)::integer into awarded from told;

  return awarded;
end;
$$;

revoke all on function public.achievements_earned(uuid) from public, anon, authenticated;
revoke all on function public.achievements_evaluate(uuid) from public, anon, authenticated;

comment on function public.achievements_evaluate(uuid) is
  'Awards any achievement the player now satisfies. Called from quiz_submit_answer and '
  'flashcard_review; never called directly by the client, which is why it takes a user id '
  'rather than reading auth.uid().';
