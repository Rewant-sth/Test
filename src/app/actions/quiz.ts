'use server'

import { redirect } from 'next/navigation'

import { createClient } from '@/lib/supabase/server'

/**
 * Thin wrappers over the database functions.
 *
 * Deliberately thin. Every rule that matters — what the answer is, how long it took, what the
 * rating becomes — lives in `quiz_submit_answer` and the functions beside it, because those
 * run inside the database where the client cannot reach them. Anything decided here could be
 * decided by whoever is calling, so nothing is.
 */

export type ServedQuestion = {
  attemptId: string
  questionId: string
  stem: string
  options: string[]
  hint: string | null
  source: string | null
  questionRating: number
  parMs: number | null
  answered: number
  target: number
}

export type AnswerResult = {
  isCorrect: boolean
  correctIndex: number
  explanation: string | null
  elapsedMs: number
  ratingDelta: number
  newRating: number
  answered: number
  target: number
}

export async function startQuizSession(formData: FormData): Promise<void> {
  const supabase = await createClient()
  const examCategoryId = formData.get('exam_category_id') as string
  const count = Number(formData.get('count') ?? 10)

  const { data, error } = await supabase.rpc('quiz_start_session', {
    p_exam_category_id: examCategoryId,
    p_count: Number.isFinite(count) ? count : 10,
  })

  if (error || !data) {
    // Almost always "not signed in"; the login page is where that is fixed.
    redirect('/login?next=/arena')
  }

  redirect(`/arena/play/${data}`)
}

/**
 * The next question, or null when the round is over.
 *
 * Null covers two endings that look the same to a player: the target count is reached, or the
 * bank has no unseen question left at their level. Both mean "show the results".
 */
export async function nextQuestion(sessionId: string): Promise<ServedQuestion | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('quiz_next_question', { p_session_id: sessionId })

  if (error) throw new Error(error.message)
  const row = data?.[0]
  if (!row) return null

  return {
    attemptId: row.attempt_id,
    questionId: row.question_id,
    stem: row.stem,
    options: row.options,
    hint: row.hint,
    source: row.source,
    questionRating: row.question_rating,
    parMs: row.par_ms,
    answered: row.answered_count,
    target: row.target_count,
  }
}

export async function submitAnswer(
  attemptId: string,
  choice: number
): Promise<AnswerResult> {
  const supabase = await createClient()
  // Note what is *not* sent: any measure of how long this took. The database took the time
  // when it served the question and takes it again now.
  const { data, error } = await supabase.rpc('quiz_submit_answer', {
    p_attempt_id: attemptId,
    p_choice: choice,
  })

  if (error) throw new Error(error.message)
  const row = data?.[0]
  if (!row) throw new Error('That answer could not be recorded')

  return {
    isCorrect: row.is_correct,
    correctIndex: row.correct_index,
    explanation: row.explanation,
    elapsedMs: row.elapsed_ms,
    ratingDelta: row.rating_delta,
    newRating: row.new_rating,
    answered: row.answered_count,
    target: row.target_count,
  }
}

export async function finishSession(sessionId: string): Promise<void> {
  const supabase = await createClient()
  await supabase.rpc('quiz_finish_session', { p_session_id: sessionId })
}

export async function saveFlashcard(questionId: string): Promise<{ ok: boolean }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('flashcard_save', { p_question_id: questionId })
  return { ok: !error }
}

export async function reviewFlashcard(
  cardId: string,
  grade: number
): Promise<{ nextInterval: number } | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('flashcard_review', {
    p_card_id: cardId,
    p_grade: grade,
  })

  if (error) return null
  return { nextInterval: data?.[0]?.next_interval ?? 1 }
}

/**
 * Tell the server the question is on screen.
 *
 * Paired with prefetching: the runner asks for the next question while the reader is still on
 * the result screen, so the attempt exists well before anybody sees it. Elapsed time is
 * measured from this call rather than from when the row was created, which is both what makes
 * prefetching honest and — even without it — more accurate than charging somebody for the
 * latency of delivering their own question.
 *
 * Fire-and-forget by design. If it fails the server falls back to `served_at`, which is exactly
 * the behaviour that existed before, so there is nothing here worth blocking a reader over.
 */
export async function markQuestionShown(attemptId: string): Promise<void> {
  const supabase = await createClient()
  await supabase.rpc('quiz_mark_shown', { p_attempt_id: attemptId })
}
