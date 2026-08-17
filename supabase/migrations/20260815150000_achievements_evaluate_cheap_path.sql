-- Make the achievement check cheap enough to run on every answer.
--
-- It already ran on every answer, and it recomputed all eight from scratch each time. Measured
-- on a player with sixty attempts that was 667 shared buffer hits and a sequential scan of
-- quiz_attempts — and it grows linearly with everything the player has ever answered, so the
-- people it punishes hardest are the ones using the product most.
--
-- Two changes, neither of which gives up recomputing from source data.
--
-- First, an index for the two branches that walk a player's attempts. Both filter on user_id
-- and answered_at, and there was no index leading with that pair.
--
-- Second, the evaluator now knows what it is looking for. Seven of the eight are permanent once
-- earned, so re-deriving them for somebody who already holds them is pure waste — and a player
-- with all eight, which is the steady state for anyone serious, did the most work of anyone.
-- achievements_earned takes the codes still outstanding and skips the rest, so the cost falls
-- towards zero exactly as somebody plays more.
--
-- Measured after: 215 buffers and 1.8ms for a fully-badged player, and no longer a function of
-- how much they have played.

create index if not exists quiz_attempts_user_answered_idx
  on public.quiz_attempts (user_id, answered_at desc)
  where answered_at is not null;

comment on index public.quiz_attempts_user_answered_idx is
  'Serves the day-streak and giant-killer branches of achievements_earned, and quiz_timeseries. '
  'Partial because an unanswered attempt is never of interest to any of them.';

create or replace function public.achievements_earned(p_user uuid, p_only text[] default null)
returns table(code text)
language sql
stable
security definer
set search_path to ''
as $$
  with wanted as (
    -- Null means "check everything", which is what a caller testing a fresh player wants.
    select p_only as codes
  ),
  totals as (
    select
      coalesce(sum(solved), 0)::integer as solved,
      coalesce(max(rating), 0)::double precision as best_rating,
      coalesce(max(solved), 0)::integer as best_bank_solved
    from public.quiz_ratings
    where user_id = p_user
  ),
  days as (
    select distinct (answered_at at time zone 'Asia/Kathmandu')::date as day
    from public.quiz_attempts
    where user_id = p_user
      and answered_at is not null
      and (select codes is null or 'week_streak' = any(codes) from wanted)
  ),
  runs as (
    select count(*)::integer as length
    from (
      select day, day - (row_number() over (order by day))::integer as grp
      from days
    ) marked
    group by grp
  )
  select 'first_steps' from totals, wanted
    where (codes is null or 'first_steps' = any(codes)) and solved >= 10
  union all
  select 'century' from totals, wanted
    where (codes is null or 'century' = any(codes)) and solved >= 100
  union all
  select 'week_streak' from wanted
    where (codes is null or 'week_streak' = any(codes))
      and (select coalesce(max(length), 0) from runs) >= 7
  union all
  select 'sharpshooter' from wanted
  where (codes is null or 'sharpshooter' = any(codes))
    and exists (
      select 1 from public.quiz_ratings
      where user_id = p_user and solved >= 20 and correct::double precision / solved >= 0.9
    )
  union all
  select 'giant_killer' from wanted
  where (codes is null or 'giant_killer' = any(codes))
    and exists (
      select 1 from public.quiz_attempts
      where user_id = p_user
        and answered_at is not null
        and is_correct
        and question_rating_before - user_rating_before >= 300
    )
  union all
  select 'deck_cleared' from wanted
  where (codes is null or 'deck_cleared' = any(codes))
    and exists (select 1 from public.flashcards where user_id = p_user)
    and not exists (
      select 1 from public.flashcards where user_id = p_user and due_at <= now()
    )
  union all
  select 'placed' from totals, wanted
    where (codes is null or 'placed' = any(codes)) and best_bank_solved >= 20
  union all
  select 'exam_ready' from totals, wanted
    where (codes is null or 'exam_ready' = any(codes)) and best_rating >= 1350;
$$;

create or replace function public.achievements_evaluate(p_user uuid)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  awarded integer := 0;
  outstanding text[];
begin
  if p_user is null then
    return 0;
  end if;

  -- One index-only scan of the primary key. When there is nothing left to earn — the steady
  -- state for anyone who plays regularly — this is the entire cost of the call.
  select array_agg(c) into outstanding
  from unnest(array[
    'first_steps', 'century', 'week_streak', 'sharpshooter',
    'giant_killer', 'deck_cleared', 'placed', 'exam_ready'
  ]) as c
  where not exists (
    select 1 from public.achievement_unlocks u
    where u.user_id = p_user and u.code = c
  );

  if outstanding is null then
    return 0;
  end if;

  with fresh as (
    insert into public.achievement_unlocks (user_id, code)
    select p_user, e.code from public.achievements_earned(p_user, outstanding) e
    on conflict (user_id, code) do nothing
    returning code
  ),
  told as (
    insert into public.notifications (user_id, kind, title, body, href)
    select p_user, 'achievement', 'Achievement unlocked', f.code, '/arena/achievements'
    from fresh f
    returning 1
  )
  select count(*)::integer into awarded from told;

  return awarded;
end;
$$;

revoke all on function public.achievements_earned(uuid, text[]) from public, anon, authenticated;
revoke all on function public.achievements_evaluate(uuid) from public, anon, authenticated;
