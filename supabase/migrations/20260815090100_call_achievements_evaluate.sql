-- Call the evaluator from the two places a badge can become true.
--
-- Both functions are reproduced in full because Postgres has no way to append to an existing
-- one; the only change in each is the `perform public.achievements_evaluate(uid)` near the end.
--
-- It sits after all the scoring work and before the return, inside the same transaction. That
-- ordering is the point: if awarding a badge ever fails, it takes the answer down with it and
-- the player retries — which is the correct trade only because the alternative, a committed
-- answer whose badge silently vanished, is the one failure a player would notice and could not
-- recover from. Nothing here can fail on its own anyway; it is inserts into two tables the
-- caller already owns.

CREATE OR REPLACE FUNCTION public.quiz_submit_answer(p_attempt_id uuid, p_choice integer)
 RETURNS TABLE(is_correct boolean, correct_index integer, explanation text, elapsed_ms integer, rating_delta double precision, new_rating double precision, answered_count integer, target_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  attempt public.quiz_attempts%rowtype;
  question public.quiz_questions%rowtype;
  session public.quiz_sessions%rowtype;
  rating_row public.quiz_ratings%rowtype;
  expected double precision;
  actual double precision;
  k_user double precision;
  k_question double precision;
  delta double precision;
  updated_rating double precision;
  spent integer;
  answered_right boolean;
begin
  if uid is null then
    raise exception 'Sign in to play';
  end if;

  select * into attempt from public.quiz_attempts where id = p_attempt_id;
  if not found or attempt.user_id <> uid then
    raise exception 'Attempt not found';
  end if;

  select * into question from public.quiz_questions where id = attempt.question_id;
  select * into session from public.quiz_sessions where id = attempt.session_id;

  if attempt.answered_at is not null then
    return query
    select attempt.is_correct, question.correct_index, question.explanation, attempt.elapsed_ms,
           coalesce(attempt.user_rating_after - attempt.user_rating_before, 0),
           coalesce(attempt.user_rating_after, 1200),
           session.answered_count, session.target_count;
    return;
  end if;

  spent := public.quiz_cap_ms(
    (extract(epoch from (now() - attempt.served_at)) * 1000)::bigint
  );

  answered_right := (p_choice is not distinct from question.correct_index);

  select * into rating_row
  from public.quiz_ratings
  where user_id = uid and exam_category_id = session.exam_category_id;

  if not found then
    insert into public.quiz_ratings (user_id, exam_category_id)
    values (uid, session.exam_category_id)
    returning * into rating_row;
  end if;

  expected := 1.0 / (1.0 + power(10.0, (question.rating - rating_row.rating) / 400.0));
  actual := case when answered_right then 1.0 else 0.0 end;

  k_user := case
    when rating_row.solved < 30 then 40.0
    when rating_row.solved < 100 then 20.0
    else 10.0
  end;

  k_question := case when question.times_served < 50 then 24.0 else 8.0 end;

  delta := k_user * (actual - expected);
  updated_rating := rating_row.rating + delta;

  update public.quiz_attempts
  set answered_at = now(),
      chosen_index = p_choice,
      is_correct = answered_right,
      elapsed_ms = spent,
      user_rating_after = updated_rating,
      question_rating_before = question.rating
  where id = p_attempt_id;

  update public.quiz_questions
  set rating = least(greatest(question.rating - k_question * (actual - expected), 400), 2600),
      times_answered = times_answered + 1,
      times_correct = times_correct + case when answered_right then 1 else 0 end,
      total_ms = total_ms + spent,
      updated_at = now()
  where id = question.id;

  update public.quiz_ratings
  set rating = updated_rating,
      solved = solved + 1,
      correct = correct + case when answered_right then 1 else 0 end,
      current_streak = case when answered_right then current_streak + 1 else 0 end,
      best_streak = greatest(best_streak, case when answered_right then current_streak + 1 else 0 end),
      total_ms = total_ms + spent,
      updated_at = now()
  where user_id = uid and exam_category_id = session.exam_category_id;

  update public.quiz_sessions
  set answered_count = answered_count + 1,
      correct_count = correct_count + case when answered_right then 1 else 0 end,
      rating_after = updated_rating
  where id = session.id
  returning * into session;

  perform public.achievements_evaluate(uid);

  return query
  select answered_right, question.correct_index, question.explanation, spent,
         delta, updated_rating, session.answered_count, session.target_count;
end;
$function$;

CREATE OR REPLACE FUNCTION public.flashcard_review(p_card_id uuid, p_grade integer)
 RETURNS TABLE(next_due timestamp with time zone, next_interval integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  card public.flashcards%rowtype;
  g integer := least(greatest(coalesce(p_grade, 0), 0), 5);
  new_ease double precision;
  new_interval integer;
  new_reps integer;
  new_lapses integer;
begin
  select * into card from public.flashcards where id = p_card_id;
  if not found or card.user_id <> uid then
    raise exception 'Card not found';
  end if;

  new_ease := greatest(1.3, card.ease + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02)));

  if g < 3 then
    new_reps := 0;
    new_lapses := card.lapses + 1;
    new_interval := 1;
  else
    new_reps := card.reps + 1;
    new_lapses := card.lapses;
    new_interval := case
      when new_reps = 1 then 1
      when new_reps = 2 then 6
      else greatest(1, round(card.interval_days * new_ease)::integer)
    end;
  end if;

  update public.flashcards
  set ease = new_ease,
      interval_days = new_interval,
      reps = new_reps,
      lapses = new_lapses,
      due_at = now() + make_interval(days => new_interval)
  where id = p_card_id;

  perform public.achievements_evaluate(uid);

  return query select now() + make_interval(days => new_interval), new_interval;
end;
$function$;

-- Backfill: awards only what stored data already made true, for everyone who played before
-- there was anything to write it down.
select sum(public.achievements_evaluate(user_id))
from (select distinct user_id from public.quiz_ratings) played;
