-- One player's standing in every bank, ranks included, in a single round trip.
--
-- The profile page was computing rank with a COUNT per bank, issued from the application
-- inside a loop — so a player active in four banks paid four sequential round trips to Tokyo
-- on top of the two the page already made, and every one of them waited on the last. That is
-- the classic N+1, and it is worth naming as such because the fix is not "make the count
-- faster": the count was never the expensive part, the round trip was.
--
-- A window function ranks every player in every bank once, and the row for this player is
-- picked out of it. Same numbers, one trip, and the cost no longer depends on how many banks
-- somebody plays.
--
-- It is also now the only definition of what a rank is. It was previously written out three
-- times — here, in getRank, and inside leaderboard_neighbourhood — and three copies of a rule
-- is three chances for the profile page and the board to disagree about what place somebody
-- is in.
create or replace function public.player_standings(p_user uuid)
returns table(
  category_name text,
  category_slug text,
  rating double precision,
  solved integer,
  correct integer,
  best_streak integer,
  rank integer,
  rated_players integer
)
language sql
stable
security definer
set search_path to ''
as $$
  with ranked as (
    select
      r.user_id,
      r.exam_category_id,
      r.rating,
      r.solved,
      r.correct,
      r.best_streak,
      -- Ties broken by who got there on fewer answers, matching the board exactly. Without
      -- the same tiebreak a player could be 7th on one page and 8th on the other.
      case when r.solved >= 20
        then rank() over (
          partition by r.exam_category_id
          order by r.rating desc, r.solved asc, r.user_id asc
        )
      end as place,
      count(*) filter (where r.solved >= 20) over (partition by r.exam_category_id) as rated
    from public.quiz_ratings r
  )
  select
    c.name,
    c.slug,
    ranked.rating,
    ranked.solved,
    ranked.correct,
    ranked.best_streak,
    ranked.place::integer,
    ranked.rated::integer
  from ranked
  join public.exam_categories c on c.id = ranked.exam_category_id
  where ranked.user_id = p_user
  order by ranked.rating desc;
$$;

grant execute on function public.player_standings(uuid) to anon, authenticated;

comment on function public.player_standings(uuid) is
  'Standing and rank per bank for one player, in one round trip. The single definition of rank '
  'in the system — the leaderboard and the profile page must not be able to disagree.';
