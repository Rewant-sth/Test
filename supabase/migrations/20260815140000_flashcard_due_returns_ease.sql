-- Return the card's ease alongside its interval.
--
-- The review buttons say what each grade will cost — "in 6 days", "in 3 weeks" — and SM-2
-- computes that from interval x ease. Without the ease the client can only assume the 2.5 it
-- started at, and every card graded a few times has drifted off it. A preview that says three
-- weeks when the scheduler means two is worse than no preview at all, because somebody is
-- choosing between the buttons on the strength of it.
drop function if exists public.flashcard_due(integer);

create function public.flashcard_due(p_limit integer default 20)
returns table(
  card_id uuid,
  question_id uuid,
  stem text,
  options text[],
  correct_index integer,
  explanation text,
  hint text,
  due_at timestamp with time zone,
  interval_days integer,
  reps integer,
  ease double precision
)
language plpgsql
security definer
set search_path to ''
as $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in to review';
  end if;

  return query
  select c.id, q.id, q.stem, q.options, q.correct_index, q.explanation, q.hint,
         c.due_at, c.interval_days, c.reps, c.ease
  from public.flashcards c
  join public.quiz_questions q on q.id = c.question_id
  where c.user_id = uid and c.due_at <= now()
  order by c.due_at
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$function$;
