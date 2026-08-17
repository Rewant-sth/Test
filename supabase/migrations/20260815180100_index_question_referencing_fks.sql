-- Index the foreign keys that point at a question.
--
-- Deleting a question makes Postgres check every table that references it, and an unindexed
-- referencing column means a sequential scan per row deleted. Now that the admin can delete a
-- whole selection, that is the difference between removing four hundred bad imports in a moment
-- and a statement that scans quiz_attempts four hundred times.
--
-- quiz_attempts already had (user_id, question_id), which cannot serve a lookup by question
-- alone — the leading column is wrong. flashcards had the same composite and the same gap.
--
-- Only these two. The advisor also lists created_by, granted_by, invited_by and similar; those
-- are display columns nothing filters or cascades on, and an index that is never read is a tax
-- on every write, so they stay unindexed on purpose.

create index if not exists quiz_attempts_question_idx
  on public.quiz_attempts (question_id);

create index if not exists flashcards_question_idx
  on public.flashcards (question_id);

comment on index public.quiz_attempts_question_idx is
  'For the foreign key check when a question is deleted, and for per-question analytics. The '
  'composite (user_id, question_id) cannot serve either: its leading column is the user.';
