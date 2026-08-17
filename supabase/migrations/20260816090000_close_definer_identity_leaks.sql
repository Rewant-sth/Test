-- Close two holes in the anonymity guarantee.
--
-- When `player_identities` was introduced the claim was that no code path could leak a hidden
-- player's real name, because every reader of other people goes through the projection and
-- `profiles` refuses the row. Both halves were true for anything reading through RLS. Neither
-- applies to a SECURITY DEFINER function, which runs as the owner and bypasses row level
-- security entirely — and two of them were still joining `profiles` for a display name:
--
--   * live_standings            — the competition scoreboard
--   * leaderboard_neighbourhood — "the board around you" on the Arena dashboard
--
-- So an anonymous player appeared under their nickname on the main leaderboard and under their
-- real name on these two. The switch says your name is replaced everywhere other people can
-- see you; on these two surfaces it was not.
--
-- Both now read player_identities, the same source the rest of the app uses, which contains no
-- private data to leak. The avatar comes from there too, already nulled for hidden players, so
-- a photograph cannot identify somebody the name no longer does.

create or replace function public.live_standings(p_quiz_id uuid)
returns table(user_id uuid, display_name text, score integer, correct integer)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.user_id, coalesce(pi.public_name, 'Player'), p.score, p.correct
  from public.live_participants p
  left join public.player_identities pi on pi.user_id = p.user_id
  where p.quiz_id = p_quiz_id
  order by p.score desc, p.correct desc, p.joined_at
  limit 50;
$function$;

create or replace function public.leaderboard_neighbourhood(p_exam_category_id uuid, p_span integer default 2)
returns table(rank integer, user_id uuid, display_name text, avatar_url text, rating double precision, correct integer, solved integer, is_you boolean)
language sql
stable
security definer
set search_path to ''
as $function$
  with board as (
    select r.user_id, r.rating, r.correct, r.solved,
           row_number() over (order by r.rating desc, r.solved asc, r.user_id asc)::integer as rank
    from public.quiz_ratings r
    where r.exam_category_id = p_exam_category_id and r.solved >= 20
  ),
  me as (select rank from board where user_id = (select auth.uid()))
  select b.rank, b.user_id,
         coalesce(pi.public_name, 'Player'), pi.avatar_url,
         b.rating, b.correct, b.solved,
         b.user_id = (select auth.uid())
  from board b
  left join public.player_identities pi on pi.user_id = b.user_id
  where b.rank between
      coalesce((select rank from me), 1) - least(greatest(coalesce(p_span, 2), 1), 10)
    and
      coalesce((select rank from me), 1) + least(greatest(coalesce(p_span, 2), 1), 10)
  order by b.rank;
$function$;
