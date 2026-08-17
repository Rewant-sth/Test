-- Quiz Arena gameplay. Every function here is SECURITY DEFINER because quiz_questions is
-- unreadable to ordinary users by design — see the schema migration. These are the only way
-- in, and they are what guarantees three things a client can never be trusted with:
--
--   1. the answer is not sent until it has been given,
--   2. the clock is the database's, not the browser's,
--   3. a rating is written by the grader, never by the player.

-- Solve times are capped before they are recorded anywhere. Somebody who opens a question and
-- comes back after lunch would otherwise define "par" for everyone else and wreck their own
-- average. Two minutes is far beyond an honest attempt at a multiple-choice question.
create or replace function public.quiz_cap_ms(p_ms bigint)
returns integer
language sql
immutable
set search_path to ''
as $function$
  select least(greatest(coalesce(p_ms, 0), 0), 120000)::integer;
$function$;

-- ---------------------------------------------------------------------------------------
-- Starting a sitting
-- ---------------------------------------------------------------------------------------

create or replace function public.quiz_start_session(
  p_exam_category_id uuid,
  p_count integer default 10
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
  current_rating double precision;
  session_id uuid;
begin
  if uid is null then
    raise exception 'Sign in to play';
  end if;

  -- Clamped rather than rejected: the count comes from a URL, and a nonsense number should
  -- start a normal round rather than an error page.
  p_count := least(greatest(coalesce(p_count, 10), 1), 50);

  select rating into current_rating
  from public.quiz_ratings
  where user_id = uid and exam_category_id = p_exam_category_id;

  insert into public.quiz_sessions (user_id, exam_category_id, target_count, rating_before)
  values (uid, p_exam_category_id, p_count, coalesce(current_rating, 1200))
  returning id into session_id;

  return session_id;
end;
$function$;

revoke all on function public.quiz_start_session(uuid, integer) from public;
grant execute on function public.quiz_start_session(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Serving a question
-- ---------------------------------------------------------------------------------------

-- Returns the next question for a session, without its answer, and starts its clock.
--
-- Selection is the "path": a question rated near the player, never one they have seen. The
-- band widens in steps rather than being wide from the start, so a well-stocked bank gives a
-- close match and a thin one still gives a question instead of nothing.
--
-- Re-entrant on purpose. A refresh mid-question returns the same unanswered attempt rather
-- than burning a new question, which also means a player cannot skip past a hard one by
-- reloading.
create or replace function public.quiz_next_question(p_session_id uuid)
returns table (
  attempt_id uuid,
  question_id uuid,
  stem text,
  options text[],
  hint text,
  source text,
  question_rating double precision,
  par_ms integer,
  answered_count integer,
  target_count integer
)
language plpgsql
security definer
set search_path to ''
as $function$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  session public.quiz_sessions%rowtype;
  user_rating double precision;
  band double precision;
  candidate_count integer;
  picked uuid;
  new_attempt uuid;
  existing public.quiz_attempts%rowtype;
begin
  if uid is null then
    raise exception 'Sign in to play';
  end if;

  select * into session from public.quiz_sessions where id = p_session_id;
  if not found or session.user_id <> uid then
    raise exception 'Session not found';
  end if;
  if session.ended_at is not null then
    raise exception 'This round is already finished';
  end if;

  -- An unanswered attempt already open: hand it back unchanged, clock and all.
  select * into existing
  from public.quiz_attempts
  where session_id = p_session_id and answered_at is null
  order by served_at desc
  limit 1;

  if found then
    return query
    select a.id, q.id, q.stem, q.options, q.hint, q.source, q.rating,
           case when q.times_served > 0 then (q.total_ms / q.times_served)::integer else null end,
           session.answered_count, session.target_count
    from public.quiz_attempts a
    join public.quiz_questions q on q.id = a.question_id
    where a.id = existing.id;
    return;
  end if;

  if session.answered_count >= session.target_count then
    return;
  end if;

  select rating into user_rating
  from public.quiz_ratings
  where user_id = uid and exam_category_id = session.exam_category_id;
  user_rating := coalesce(user_rating, 1200);

  -- Widening bands. The last is unbounded, so a small bank still plays.
  foreach band in array array[150, 300, 600, 3000]::double precision[]
  loop
    select count(*) into candidate_count
    from public.quiz_questions q
    where q.exam_category_id = session.exam_category_id
      and q.status = 'published'
      and q.rating between user_rating - band and user_rating + band
      and not exists (
        select 1 from public.quiz_attempts a
        where a.user_id = uid and a.question_id = q.id
      );

    exit when candidate_count > 0;
  end loop;

  if coalesce(candidate_count, 0) = 0 then
    -- The bank is exhausted for this player. Better to end the round cleanly than to repeat
    -- questions they have already been rated on.
    return;
  end if;

  -- Random offset into the candidate set rather than `order by random()`, which would sort
  -- the whole bank on every question served.
  select q.id into picked
  from public.quiz_questions q
  where q.exam_category_id = session.exam_category_id
    and q.status = 'published'
    and q.rating between user_rating - band and user_rating + band
    and not exists (
      select 1 from public.quiz_attempts a
      where a.user_id = uid and a.question_id = q.id
    )
  offset floor(random() * candidate_count)
  limit 1;

  insert into public.quiz_attempts (session_id, user_id, question_id, user_rating_before)
  values (p_session_id, uid, picked, user_rating)
  returning id into new_attempt;

  update public.quiz_questions set times_served = times_served + 1 where id = picked;

  return query
  select new_attempt, q.id, q.stem, q.options, q.hint, q.source, q.rating,
         case when q.times_served > 0 then (q.total_ms / q.times_served)::integer else null end,
         session.answered_count, session.target_count
  from public.quiz_questions q
  where q.id = picked;
end;
$function$;

revoke all on function public.quiz_next_question(uuid) from public;
grant execute on function public.quiz_next_question(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Grading, and the rating update
-- ---------------------------------------------------------------------------------------

-- Grades an answer and moves both ratings.
--
--   E = 1 / (1 + 10^((question - player) / 400))
--   player   += K_player   * (S - E)
--   question -= K_question * (S - E)
--
-- The property that matters: beating a question far above you is worth a lot, and answering
-- one far below you is worth almost nothing. That is what stops the leaderboard from simply
-- ranking whoever answered the most, and it is why difficulty is measured from real answers
-- instead of guessed by an admin.
--
-- Idempotent. A double-click or a retried request finds the attempt already answered and
-- returns the same result rather than scoring it twice.
create or replace function public.quiz_submit_answer(
  p_attempt_id uuid,
  p_choice integer
)
returns table (
  is_correct boolean,
  correct_index integer,
  explanation text,
  elapsed_ms integer,
  rating_delta double precision,
  new_rating double precision,
  answered_count integer,
  target_count integer
)
language plpgsql
security definer
set search_path to ''
as $function$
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

  -- Already graded: replay the stored result untouched.
  if attempt.answered_at is not null then
    return query
    select attempt.is_correct, question.correct_index, question.explanation, attempt.elapsed_ms,
           coalesce(attempt.user_rating_after - attempt.user_rating_before, 0),
           coalesce(attempt.user_rating_after, 1200),
           session.answered_count, session.target_count;
    return;
  end if;

  -- The clock is the database's. Nothing the client sends about timing is read at all, which
  -- is the only reason the recorded time is worth showing on a leaderboard.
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

  -- A new player moves fast so they reach their real level in about twenty answers, then
  -- slows so the rating stops jumping around once it means something.
  k_user := case
    when rating_row.solved < 30 then 40.0
    when rating_row.solved < 100 then 20.0
    else 10.0
  end;

  -- A question settles as evidence accumulates, so an early run of strong players cannot
  -- permanently mislabel it as easy.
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

  return query
  select answered_right, question.correct_index, question.explanation, spent,
         delta, updated_rating, session.answered_count, session.target_count;
end;
$function$;

revoke all on function public.quiz_submit_answer(uuid, integer) from public;
grant execute on function public.quiz_submit_answer(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Ending a sitting
-- ---------------------------------------------------------------------------------------

create or replace function public.quiz_finish_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
begin
  update public.quiz_sessions
  set ended_at = coalesce(ended_at, now())
  where id = p_session_id and user_id = uid;
end;
$function$;

revoke all on function public.quiz_finish_session(uuid) from public;
grant execute on function public.quiz_finish_session(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Flashcards
-- ---------------------------------------------------------------------------------------

-- Saving is gated on having answered the question. Without that check this would be a way to
-- read any question in the bank on demand, which is the same hole the RLS policy closes.
create or replace function public.flashcard_save(p_question_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
  card_id uuid;
begin
  if uid is null then
    raise exception 'Sign in to save cards';
  end if;

  if not exists (
    select 1 from public.quiz_attempts
    where user_id = uid and question_id = p_question_id and answered_at is not null
  ) then
    raise exception 'You can only save a question you have answered';
  end if;

  insert into public.flashcards (user_id, question_id)
  values (uid, p_question_id)
  on conflict (user_id, question_id) do update set user_id = excluded.user_id
  returning id into card_id;

  return card_id;
end;
$function$;

revoke all on function public.flashcard_save(uuid) from public;
grant execute on function public.flashcard_save(uuid) to authenticated;

-- SM-2. Grades are 0-5; the UI sends 1 (Again), 3 (Hard), 4 (Good), 5 (Easy).
--
-- Below 3 the card failed: the interval collapses to a day and the count restarts, because a
-- card you have just forgotten needs seeing again tomorrow whatever its history. Above it the
-- interval stretches by the easiness factor, which itself drifts up on easy cards and down on
-- hard ones — so the schedule fits the individual card rather than a fixed ladder.
create or replace function public.flashcard_review(p_card_id uuid, p_grade integer)
returns table (next_due timestamptz, next_interval integer)
language plpgsql
security definer
set search_path to ''
as $function$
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

  -- The standard SM-2 curve. Clamped at 1.3, below which a card would never leave the queue.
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

  return query select now() + make_interval(days => new_interval), new_interval;
end;
$function$;

revoke all on function public.flashcard_review(uuid, integer) from public;
grant execute on function public.flashcard_review(uuid, integer) to authenticated;

-- The review queue, with the question text the cards are for. A function rather than a view
-- because quiz_questions is unreadable to the user, and this is the controlled way to see
-- only the questions they have saved.
create or replace function public.flashcard_due(p_limit integer default 20)
returns table (
  card_id uuid,
  question_id uuid,
  stem text,
  options text[],
  correct_index integer,
  explanation text,
  hint text,
  due_at timestamptz,
  interval_days integer,
  reps integer
)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in to review';
  end if;

  return query
  select c.id, q.id, q.stem, q.options, q.correct_index, q.explanation, q.hint,
         c.due_at, c.interval_days, c.reps
  from public.flashcards c
  join public.quiz_questions q on q.id = c.question_id
  where c.user_id = uid and c.due_at <= now()
  order by c.due_at
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$function$;

revoke all on function public.flashcard_due(integer) from public;
grant execute on function public.flashcard_due(integer) to authenticated;
