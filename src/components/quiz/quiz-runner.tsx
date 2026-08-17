'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowRight, BookmarkPlus, Check, Lightbulb, X } from 'lucide-react'

import {
  finishSession,
  markQuestionShown,
  nextQuestion,
  saveFlashcard,
  submitAnswer,
  type AnswerResult,
  type ServedQuestion,
} from '@/app/actions/quiz'
import { Mascot } from '@/components/quiz/mascot'
import type { Pose } from '@/lib/mascot'
import { formatDuration } from '@/lib/quiz'
import { cardClass, primaryButton, secondaryButtonClass } from '@/lib/ui'

type Reviewed = {
  question: ServedQuestion
  result: AnswerResult
  saved: boolean
}

/**
 * One round of the arena.
 *
 * The timer on screen is decoration — it counts up from when this component mounted so the
 * player can feel the clock, but nothing it says is ever sent anywhere. The elapsed time that
 * counts comes back from the server with the result, measured from when the question reached
 * the screen. That split is deliberate: a displayed timer has to be responsive, and a recorded
 * one has to be trustworthy, and those are different requirements.
 *
 * Questions are fetched one ahead, during the result screen. See `prefetched` below — the
 * short version is that the work has not got cheaper, it has moved to where nobody is waiting
 * on it, and `quiz_mark_shown` is what stops that moving the clock too.
 */
export function QuizRunner({
  sessionId,
  domainSlug,
  initialQuestion,
}: {
  sessionId: string
  domainSlug: string
  initialQuestion: ServedQuestion | null
}) {
  const [question, setQuestion] = useState<ServedQuestion | null>(initialQuestion)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [reviewed, setReviewed] = useState<Reviewed[]>([])
  const [showHint, setShowHint] = useState(false)
  const [saved, setSaved] = useState(false)
  const [done, setDone] = useState(initialQuestion === null)
  const [pending, startTransition] = useTransition()

  /**
   * The question after this one, fetched while the reader is still on the result screen.
   *
   * This is the whole optimisation: a round of ten used to contain ten waits on a round trip to
   * Tokyo, each one landing at the exact moment somebody had decided to keep going. The work
   * has not got cheaper — it has moved into a window where nobody is waiting on it, which is
   * the several seconds spent reading an explanation.
   *
   * `null` means nothing is prefetched; `'exhausted'` means the prefetch came back empty and
   * the round is over, which has to be distinguishable from "not tried yet" or the last
   * question would fetch forever.
   */
  const prefetched = useRef<ServedQuestion | 'exhausted' | null>(null)
  const prefetching = useRef(false)

  // Guards a double-click: the server is idempotent per attempt, but a second in-flight
  // request would still race the UI into an inconsistent state.
  const submitting = useRef(false)

  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (result || done) return
    setElapsed(0)
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Date.now() - started), 100)
    return () => clearInterval(timer)
  }, [question?.attemptId, result, done])

  const advance = useCallback(() => {
    setResult(null)
    setChosen(null)
    setShowHint(false)
    setSaved(false)

    const ready = prefetched.current
    prefetched.current = null

    // The common path: it is already here, so the next question is on screen this frame with
    // no request in between.
    if (ready && ready !== 'exhausted') {
      setQuestion(ready)
      return
    }

    if (ready === 'exhausted') {
      startTransition(async () => {
        await finishSession(sessionId)
        setDone(true)
      })
      return
    }

    // The prefetch has not landed, or failed. Identical to the old behaviour.
    startTransition(async () => {
      const next = await nextQuestion(sessionId)
      if (!next) {
        await finishSession(sessionId)
        setDone(true)
        return
      }
      setQuestion(next)
    })
  }, [sessionId])

  /**
   * Start the clock when the question is actually on screen.
   *
   * Without this the prefetched question would have been ticking since it was fetched, and the
   * reader would be charged for the time they spent reading the previous explanation. Nothing
   * waits on it: if it fails the server measures from when it served the row, which is what it
   * did before any of this existed.
   */
  useEffect(() => {
    if (!question || result) return
    void markQuestionShown(question.attemptId)
  }, [question?.attemptId, result])

  /** Fetch the next one while they read this one. */
  useEffect(() => {
    if (!result || done) return
    if (prefetched.current !== null || prefetching.current) return

    prefetching.current = true
    void nextQuestion(sessionId)
      .then((next) => {
        prefetched.current = next ?? 'exhausted'
      })
      .catch(() => {
        // Left null on purpose, so `advance` falls back to fetching in the foreground. A
        // failed optimisation must not become a failed round.
      })
      .finally(() => {
        prefetching.current = false
      })
  }, [result, done, sessionId])

  function choose(index: number) {
    if (result || submitting.current || !question) return
    submitting.current = true
    setChosen(index)

    startTransition(async () => {
      try {
        const answer = await submitAnswer(question.attemptId, index)
        setResult(answer)
        setReviewed((prior) => [...prior, { question, result: answer, saved: false }])
      } finally {
        submitting.current = false
      }
    })
  }

  function save() {
    if (!question || saved) return
    setSaved(true)
    startTransition(async () => {
      const outcome = await saveFlashcard(question.questionId)
      if (!outcome.ok) setSaved(false)
    })
  }

  if (done) {
    return <RoundSummary reviewed={reviewed} domainSlug={domainSlug} />
  }

  if (!question) {
    return (
      <div className={`${cardClass} text-center`}>
        <p className="text-zinc-500 dark:text-zinc-400">Loading the next question…</p>
      </div>
    )
  }

  const answered = result ? question.answered + 1 : question.answered
  const progress = Math.round((answered / Math.max(question.target, 1)) * 100)

  const pose: Pose = result
    ? result.isCorrect
      ? 'correct'
      : 'wrong'
    : showHint
      ? 'hint'
      : 'thinking'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
          <span>
            Question {Math.min(answered + (result ? 0 : 1), question.target)} of {question.target}
          </span>
          <span className="flex items-center gap-2 tabular-nums">
            {/* Par is what everyone else took on this question, so the timer has something to
                mean. Only shown once somebody has actually answered it. */}
            {question.parMs !== null && (
              <span className="text-zinc-400">par {formatDuration(question.parMs)}</span>
            )}
            {/* Frozen once answered, so the number sitting next to the result is the one that
                was actually recorded rather than a clock still running. */}
            <span>{result ? formatDuration(result.elapsedMs) : formatDuration(elapsed)}</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className={`${cardClass} flex flex-col gap-4`}>
        {/* Above the question on a narrow screen, beside it on a wide one — the character must
            never take width from the thing being read. */}
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <Mascot
            pose={pose}
            size="md"
            bob={!result}
            label={result ? (result.isCorrect ? 'Correct' : 'Not quite') : undefined}
          />
          <p className="text-lg leading-relaxed text-zinc-950 dark:text-zinc-50">{question.stem}</p>
        </div>

        <ul className="flex flex-col gap-2">
          {question.options.map((option, index) => {
            const isChosen = chosen === index
            const isRight = result?.correctIndex === index

            // After answering: the right option is always marked, and a wrong pick is marked
            // too, so a player sees both what they chose and what was true.
            const state = !result
              ? isChosen
                ? 'border-accent bg-accent/5'
                : 'border-black/8 hover:border-accent/50 hover:bg-black/[.02] dark:border-white/14.5 dark:hover:bg-white/[.03]'
              : isRight
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                : isChosen
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                  : 'border-black/8 opacity-60 dark:border-white/14.5'

            return (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => choose(index)}
                  disabled={Boolean(result) || pending}
                  aria-pressed={isChosen}
                  className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-default ${state}`}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-semibold">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="flex-1 text-sm text-zinc-900 dark:text-zinc-100">{option}</span>
                  {result && isRight && <Check className="size-4 shrink-0 text-emerald-600" />}
                  {result && isChosen && !isRight && <X className="size-4 shrink-0 text-red-600" />}
                </button>
              </li>
            )
          })}
        </ul>

        {!result && question.hint && (
          <div>
            {showHint ? (
              <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {question.hint}
              </p>
            ) : (
              // A hint costs nothing in rating terms, deliberately: the point is to learn the
              // topic, and somebody who needs a nudge is better served taking it than guessing.
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
              >
                <Lightbulb className="size-4" aria-hidden="true" />
                Show a hint
              </button>
            )}
          </div>
        )}
      </div>

      {result && (
        <div className={`${cardClass} flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className={`text-base font-semibold ${
                result.isCorrect
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {result.isCorrect ? 'Correct' : 'Not quite'}
            </p>
            <p className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
              {result.ratingDelta >= 0 ? '+' : ''}
              {result.ratingDelta.toFixed(1)} → {Math.round(result.newRating)}
            </p>
          </div>

          {result.explanation && (
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              {result.explanation}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={advance} disabled={pending} className={primaryButton('lg')}>
              {pending ? 'Loading…' : 'Next question'}
              <ArrowRight className="ml-1.5 inline size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saved}
              className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
            >
              <BookmarkPlus className="size-4" aria-hidden="true" />
              {saved ? 'Saved to flashcards' : 'Save as flashcard'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function RoundSummary({ reviewed, domainSlug }: { reviewed: Reviewed[]; domainSlug: string }) {
  const correct = reviewed.filter((entry) => entry.result.isCorrect).length
  const totalMs = reviewed.reduce((sum, entry) => sum + entry.result.elapsedMs, 0)
  const delta = reviewed.reduce((sum, entry) => sum + entry.result.ratingDelta, 0)
  const finalRating = reviewed.at(-1)?.result.newRating
  const missed = reviewed.filter((entry) => !entry.result.isCorrect)

  if (reviewed.length === 0) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-4 text-center`}>
        <Mascot pose="searching" size="lg" bob />
        <p className="text-zinc-600 dark:text-zinc-300">
          No new questions left at your level in this domain — you have answered them all.
        </p>
        <Link href="/arena" className={secondaryButtonClass}>
          Back to the arena
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className={`${cardClass} flex flex-col gap-4`}>
        <div className="flex items-center gap-3">
          <Mascot pose={correct > reviewed.length / 2 ? 'trophy' : 'streak'} size="lg" bob />
          <h2 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Round complete</h2>
        </div>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Correct" value={`${correct}/${reviewed.length}`} />
          <Stat label="Time" value={formatDuration(totalMs)} />
          <Stat
            label="Rating"
            value={`${delta >= 0 ? '+' : ''}${delta.toFixed(0)}`}
            sub={finalRating ? `now ${Math.round(finalRating)}` : undefined}
          />
          <Stat
            label="Average"
            value={formatDuration(Math.round(totalMs / reviewed.length))}
            sub="per question"
          />
        </dl>

        <div className="flex flex-wrap gap-2">
          <Link href={`/arena/${domainSlug}`} className={primaryButton('lg')}>
            Play another round
          </Link>
          <Link href="/arena/flashcards" className={secondaryButtonClass}>
            Review flashcards
          </Link>
        </div>
      </div>

      {missed.length > 0 && (
        <div className="flex flex-col gap-3">
          {/* The wrong answers, gathered. This is the part of a round worth reading twice, so
              it is not left mixed in with everything that went fine. */}
          <h3 className="text-base font-medium text-zinc-950 dark:text-zinc-50">
            Worth another look
          </h3>
          <ul className="flex flex-col gap-3">
            {missed.map((entry) => (
              <li key={entry.question.attemptId} className={`${cardClass} flex flex-col gap-2`}>
                <p className="text-sm text-zinc-950 dark:text-zinc-50">{entry.question.stem}</p>
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  {entry.question.options[entry.result.correctIndex]}
                </p>
                {entry.result.explanation && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {entry.result.explanation}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs tracking-wide text-zinc-400 uppercase">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
        {value}
      </dd>
      {sub && <p className="text-xs text-zinc-400">{sub}</p>}
    </div>
  )
}
