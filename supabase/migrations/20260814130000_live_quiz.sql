-- Live quiz: everybody in a room answering the same question at the same moment.
--
-- The interesting difference from the solo arena is scoring, and it is not an inconsistency.
-- The arena deliberately keeps time out of the rating because players meet a question whenever
-- they happen to sit down — one at midnight on a phone, another with an hour to spare — and
-- punishing the slower of those measures their circumstances, not their knowledge.
--
-- A live room removes exactly that objection. Everyone gets the same question at the same
-- instant with the same clock running, so speed becomes the fairest tiebreak available rather
-- than the least fair. Hence points here reward it, and hence live play does **not** feed the
-- arena rating: they measure different things under different conditions, and mixing them
-- would let a fast-fingered evening quietly inflate a rating meant to describe knowledge.

create type public.live_quiz_status as enum ('lobby', 'running', 'ended');

create table if not exists public.live_quizzes (
  id uuid primary key default gen_random_uuid(),
  -- Short, unambiguous, and typed by a person under time pressure: no O/0 or I/1.
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  title text not null check (char_length(title) between 3 and 200),
  exam_category_id uuid not null references public.exam_categories(id) on delete cascade,
  seconds_per_question integer not null default 30 check (seconds_per_question between 10 and 180),
  -- Frozen when the room is created, so every participant is asked the same things in the same
  -- order. Picking per question would let two people in one room face different papers.
  question_ids uuid[] not null check (array_length(question_ids, 1) between 1 and 50),
  -- -1 is the lobby; 0..n-1 index into question_ids.
  current_index integer not null default -1,
  -- The start of the shared clock. Every deadline in the room is derived from this, so nobody
  -- gains from a slow network or a late page load beyond what it actually cost them.
  question_started_at timestamptz,
  status public.live_quiz_status not null default 'lobby',
  host_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists live_quizzes_code_idx on public.live_quizzes (code);
create index if not exists live_quizzes_active_idx on public.live_quizzes (status, created_at desc);

alter table public.live_quizzes enable row level security;

-- Readable by signed-in users: the room state is what every participant's screen follows.
-- It carries no answers — only which index the room is on and when that started.
drop policy if exists "Live rooms are viewable by signed-in users" on public.live_quizzes;
create policy "Live rooms are viewable by signed-in users"
  on public.live_quizzes for select to authenticated using (true);

drop policy if exists "Admins manage live rooms" on public.live_quizzes;
create policy "Admins manage live rooms"
  on public.live_quizzes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.live_participants (
  quiz_id uuid not null references public.live_quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  correct integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key (quiz_id, user_id)
);

-- The live standings, read on every state change.
create index if not exists live_participants_board_idx
  on public.live_participants (quiz_id, score desc);

alter table public.live_participants enable row level security;

drop policy if exists "Participants are viewable by signed-in users" on public.live_participants;
create policy "Participants are viewable by signed-in users"
  on public.live_participants for select to authenticated using (true);

create table if not exists public.live_answers (
  quiz_id uuid not null references public.live_quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_index integer not null,
  chosen_index integer not null,
  is_correct boolean not null,
  elapsed_ms integer not null,
  points integer not null,
  answered_at timestamptz not null default now(),
  -- One answer per question per person. This is the lock that makes answering idempotent and
  -- stops a second submission from scoring again.
  primary key (quiz_id, user_id, question_index)
);

alter table public.live_answers enable row level security;

drop policy if exists "Users can view their own live answers" on public.live_answers;
create policy "Users can view their own live answers"
  on public.live_answers for select to authenticated
  using (user_id = (select auth.uid()));

-- Realtime carries the room state to every screen without polling. Only the room row and the
-- standings are published — never live_answers, which would broadcast what people picked.
do $$
begin
  alter publication supabase_realtime add table public.live_quizzes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.live_participants;
exception when duplicate_object then null;
end $$;
