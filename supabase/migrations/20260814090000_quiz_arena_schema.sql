-- Quiz Arena: a self-paced question bank with an adaptive rating.
--
-- The whole design turns on one constraint. Supabase serves tables straight over PostgREST,
-- so a `correct_index` column that any signed-in user may select is a leaderboard anybody can
-- fake with a single request. RLS cannot rescue that, because the row has to be readable for
-- the question to be shown at all.
--
-- So `quiz_questions` has no select policy for anon or authenticated. Gameplay goes through
-- the SECURITY DEFINER functions in the next migration, which hand back the stem and options
-- and never the answer, and which take the clock from the database rather than the client.

create type public.quiz_question_status as enum ('draft', 'published', 'retired');

-- ---------------------------------------------------------------------------------------
-- The bank
-- ---------------------------------------------------------------------------------------

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  -- The domain. exam_categories already exists and is what materials and roadmaps key off,
  -- so a candidate's questions, study material and roadmap all line up on one taxonomy
  -- rather than three that drift apart.
  exam_category_id uuid not null references public.exam_categories(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,

  stem text not null check (char_length(stem) between 5 and 2000),
  -- An array rather than four columns, so a two-option true/false and a five-option question
  -- are the same shape. The correct answer is an index into it.
  options text[] not null check (
    array_length(options, 1) between 2 and 6
    and array_position(options, null) is null
  ),
  correct_index integer not null check (correct_index >= 0),
  -- Shown only after answering. This is where the learning actually happens, and it becomes
  -- the back of the flashcard.
  explanation text check (explanation is null or char_length(explanation) <= 4000),
  -- A nudge rather than the answer — the flashcard's prompt for active recall.
  hint text check (hint is null or char_length(hint) <= 500),
  -- e.g. 'PSC 2081 Paper II'. Worth carrying: a candidate trusts a real past-paper question
  -- more than one somebody wrote, and it tells an admin what to audit.
  source text check (source is null or char_length(source) <= 200),

  -- Difficulty, learned from answers rather than guessed by an admin. Starts at the same
  -- 1200 a new user starts at, so an unproven question and an unproven user are an even bet.
  rating double precision not null default 1200 check (rating between 400 and 2600),
  times_served integer not null default 0,
  times_correct integer not null default 0,
  -- Capped total of solve times, for a "par time" per question. Capped on write, because
  -- somebody who opens a question and goes to lunch would otherwise define par for everyone.
  total_ms bigint not null default 0,

  status public.quiz_question_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- The index has to point at an option that exists; array_length is 1-based, the index is
  -- 0-based, so a 4-option question allows 0..3.
  constraint quiz_questions_correct_index_in_range
    check (correct_index < array_length(options, 1))
);

-- Serves question selection: published questions in one domain, near a target rating.
create index if not exists quiz_questions_pick_idx
  on public.quiz_questions (exam_category_id, status, rating);
create index if not exists quiz_questions_subject_idx
  on public.quiz_questions (subject_id) where subject_id is not null;

alter table public.quiz_questions enable row level security;

-- Deliberately admin-only, for select as well as write. Everyone else reaches questions
-- through quiz_next_question(), which omits the answer. This is the line that makes the
-- leaderboard mean something.
drop policy if exists "Only admins can read questions" on public.quiz_questions;
create policy "Only admins can read questions"
  on public.quiz_questions for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Only admins can manage questions" on public.quiz_questions;
create policy "Only admins can manage questions"
  on public.quiz_questions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------------------
-- Standing
-- ---------------------------------------------------------------------------------------

-- One row per user per domain. This is what the leaderboard reads, and why it stays fast
-- however much anybody plays: standing is maintained as answers arrive, never recomputed
-- by scanning attempts.
create table if not exists public.quiz_ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_category_id uuid not null references public.exam_categories(id) on delete cascade,

  rating double precision not null default 1200,
  solved integer not null default 0,
  correct integer not null default 0,
  current_streak integer not null default 0,
  best_streak integer not null default 0,

  -- Sum of capped solve times; the mean is derived. A true running median cannot be
  -- maintained incrementally without keeping every sample, and the cap on each write is what
  -- makes a mean honest here — it removes the "walked away mid-question" outliers that are
  -- the only reason a median would have been better.
  total_ms bigint not null default 0,

  updated_at timestamptz not null default now(),
  primary key (user_id, exam_category_id)
);

-- The leaderboard: best in a domain first. Partial, because only rated players appear.
create index if not exists quiz_ratings_leaderboard_idx
  on public.quiz_ratings (exam_category_id, rating desc)
  where solved >= 20;

alter table public.quiz_ratings enable row level security;

-- Ratings are public: a leaderboard nobody can read is not a leaderboard. Only the aggregate
-- standing is exposed here — what was answered, and how, lives in quiz_attempts, which is
-- private.
drop policy if exists "Ratings are viewable by everyone" on public.quiz_ratings;
create policy "Ratings are viewable by everyone"
  on public.quiz_ratings for select
  to authenticated, anon
  using (true);

-- No insert or update policy at all: quiz_submit_answer() is the only writer, and a user who
-- could update this row could simply set their own rating.

-- ---------------------------------------------------------------------------------------
-- Play
-- ---------------------------------------------------------------------------------------

create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_category_id uuid not null references public.exam_categories(id) on delete cascade,
  target_count integer not null default 10 check (target_count between 1 and 50),
  answered_count integer not null default 0,
  correct_count integer not null default 0,
  rating_before double precision,
  rating_after double precision,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists quiz_sessions_user_idx
  on public.quiz_sessions (user_id, started_at desc);

alter table public.quiz_sessions enable row level security;

drop policy if exists "Users can view their own sessions" on public.quiz_sessions;
create policy "Users can view their own sessions"
  on public.quiz_sessions for select
  to authenticated
  using (user_id = (select auth.uid()));

-- One row per question served, written when it is served and completed when it is answered.
-- `served_at` is the start of the clock, and it is set here rather than taken from the
-- client — which is the only reason the recorded solve time means anything.
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,

  served_at timestamptz not null default now(),
  answered_at timestamptz,
  chosen_index integer,
  is_correct boolean,
  elapsed_ms integer,

  user_rating_before double precision,
  user_rating_after double precision,
  question_rating_before double precision,

  -- A question appears at most once in a sitting.
  unique (session_id, question_id)
);

-- Drives "has this user seen this question before", which every selection asks.
create index if not exists quiz_attempts_user_question_idx
  on public.quiz_attempts (user_id, question_id);
create index if not exists quiz_attempts_session_idx
  on public.quiz_attempts (session_id, served_at);

alter table public.quiz_attempts enable row level security;

drop policy if exists "Users can view their own attempts" on public.quiz_attempts;
create policy "Users can view their own attempts"
  on public.quiz_attempts for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------
-- Flashcards
-- ---------------------------------------------------------------------------------------

-- SM-2 state per saved question. A deck nobody revisits is a bookmark; the schedule is what
-- turns it into recall, so the scheduling columns are the point of the table.
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,

  -- SM-2's easiness factor. 2.5 is the standard start; 1.3 is the floor below which a card
  -- would come back so often it never leaves the queue.
  ease double precision not null default 2.5 check (ease >= 1.3),
  interval_days integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  due_at timestamptz not null default now(),

  created_at timestamptz not null default now(),
  unique (user_id, question_id)
);

-- The review queue: this user's cards that are due.
create index if not exists flashcards_due_idx on public.flashcards (user_id, due_at);

alter table public.flashcards enable row level security;

drop policy if exists "Users can view their own flashcards" on public.flashcards;
create policy "Users can view their own flashcards"
  on public.flashcards for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own flashcards" on public.flashcards;
create policy "Users can delete their own flashcards"
  on public.flashcards for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Insert and update go through the RPCs, so a card's schedule cannot be edited into
-- permanent postponement and, more importantly, so saving a card cannot be used to read a
-- question the user was never served.
