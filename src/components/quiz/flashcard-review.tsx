'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'motion/react'
import { Check, Lightbulb, RotateCcw, Sparkles } from 'lucide-react'

import { reviewFlashcard } from '@/app/actions/quiz'
import { Mascot } from '@/components/quiz/mascot'
import { REVIEW_GRADES } from '@/lib/quiz'
import { cardClass, primaryButton, secondaryButtonClass } from '@/lib/ui'

export type DueCard = {
  cardId: string
  stem: string
  options: string[]
  correctIndex: number
  explanation: string | null
  hint: string | null
  reps: number
  intervalDays: number
  ease: number
}

/**
 * What SM-2 will actually do with this card at each grade.
 *
 * Mirrors `flashcard_review` in the database, which remains the authority — this is a preview,
 * and the server's answer is what gets stored. Worth showing anyway: "Good" and "Easy" are
 * meaningless labels until you can see that one means six days and the other a month, and a
 * scheduler nobody understands is a scheduler nobody trusts.
 *
 * It uses the card's real ease rather than assuming the 2.5 it started at, because by the third
 * review that number has moved and a preview that is confidently wrong is worse than none.
 */
function nextInterval(card: DueCard, grade: number): number {
  if (grade < 3) return 1
  const reps = card.reps + 1
  if (reps === 1) return 1
  if (reps === 2) return 6
  const ease = Math.max(1.3, card.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)))
  return Math.max(1, Math.round(card.intervalDays * ease))
}

/** Days as somebody would say them out loud. "in 21 days" is a number; "in 3 weeks" is a plan. */
function humanInterval(days: number): string {
  if (days <= 1) return 'tomorrow'
  if (days < 7) return `in ${days} days`
  if (days < 30) {
    const weeks = Math.round(days / 7)
    return weeks === 1 ? 'in a week' : `in ${weeks} weeks`
  }
  const months = Math.round(days / 30)
  return months === 1 ? 'in a month' : `in ${months} months`
}

/**
 * Each grade gets its own colour, running cool-to-warm across the row.
 *
 * Not a red-to-green scale: this is a self-report about your own memory, not a score, and
 * painting "Again" red makes an honest answer feel like a failure — which is precisely the
 * pressure that makes people click "Good" when they mean "Again" and quietly wreck their own
 * schedule. The colours separate the four options; they do not rank them. The interval
 * underneath is the real information, and it is text, so the buttons never depend on colour.
 */
const GRADE_TONE: Record<number, string> = {
  1: 'border-zinc-300 hover:border-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800',
  3: 'border-amber-300 hover:border-amber-500 hover:bg-amber-50 dark:border-amber-800/60 dark:hover:bg-amber-950/30',
  4: 'border-sky-300 hover:border-sky-500 hover:bg-sky-50 dark:border-sky-800/60 dark:hover:bg-sky-950/30',
  5: 'border-violet-300 hover:border-violet-500 hover:bg-violet-50 dark:border-violet-800/60 dark:hover:bg-violet-950/30',
}

/**
 * Active recall: the answer stays hidden until the reader commits to remembering.
 *
 * The gap between reading the question and seeing the answer is the entire exercise. A card
 * that shows both at once produces the comfortable feeling of knowing something without the
 * retrieval that builds it, so the reveal is a deliberate act — and then an honest self-report,
 * because nobody but the learner knows whether that was recall or a lucky guess.
 */
export function FlashcardReview({ cards }: { cards: DueCard[] }) {
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [pending, startTransition] = useTransition()
  const [reviewedCount, setReviewedCount] = useState(0)
  const reduceMotion = useReducedMotion()

  const card = cards[index]
  const remaining = cards.length - index

  const grade = useCallback(
    (value: number) => {
      if (!card || pending) return
      startTransition(async () => {
        await reviewFlashcard(card.cardId, value)
        setReviewedCount((n) => n + 1)
        setRevealed(false)
        setIndex((i) => i + 1)
      })
    },
    [card, pending]
  )

  /**
   * Space to flip, 1-4 to grade. A deck is reviewed dozens of cards at a sitting, and reaching
   * for the mouse each time is the difference between a habit and an abandoned feature.
   */
  useEffect(() => {
    if (!card) return

    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.tagName === 'INPUT') return

      if (!revealed && (event.code === 'Space' || event.code === 'Enter')) {
        event.preventDefault()
        setRevealed(true)
        return
      }
      if (revealed) {
        const slot = Number(event.key)
        if (slot >= 1 && slot <= REVIEW_GRADES.length) {
          event.preventDefault()
          grade(REVIEW_GRADES[slot - 1].grade)
        }
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, revealed, grade])

  if (!card) return <DeckCleared reviewed={reviewedCount} />

  const done = reviewedCount
  const total = reviewedCount + remaining

  return (
    <div className="flex flex-col gap-5">
      <Progress done={done} total={total} />

      {/* The deck. Two stubs peek out behind the live card, so the pile visibly thins as the
          session goes — a progress bar states it, but the shrinking stack is felt. They are
          decorative and hidden from assistive tech, which gets the count from the bar. */}
      <div className="relative">
        {remaining > 2 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-4 -bottom-3 h-16 rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-zinc-900"
          />
        )}
        {remaining > 1 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-2 -bottom-1.5 h-16 rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-zinc-900"
          />
        )}

        {/* The flip is a rotateY on a preserve-3d container: composited on the GPU, so it stays
            smooth on a cheap phone, and it makes the reveal feel like turning a card rather
            than a div changing its mind.

            Both faces sit in the same grid cell rather than one being absolutely positioned.
            Absolute took the back out of flow, so the container was sized by the front alone
            and a long explanation spilled out of the bottom of the card. In a grid the box
            takes the height of the taller face and nothing is ever clipped. */}
        <div className="relative [perspective:1600px]">
          <motion.div
            className="grid [transform-style:preserve-3d]"
            animate={{ rotateY: revealed ? 180 : 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="col-start-1 row-start-1 flex min-h-64 flex-col justify-between gap-5 rounded-2xl border border-black/8 bg-white p-6 shadow-sm [backface-visibility:hidden] sm:p-8 dark:border-white/14.5 dark:bg-zinc-900">
              <div className="flex flex-col gap-4">
                <span className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
                  Recall the answer
                </span>
                <p className="text-xl leading-relaxed font-medium text-balance text-zinc-950 sm:text-2xl dark:text-zinc-50">
                  {card.stem}
                </p>
                {card.hint && (
                  <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {card.hint}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setRevealed(true)}
                className={`${primaryButton('lg')} w-full sm:w-fit`}
              >
                <RotateCcw className="mr-1.5 inline size-4" aria-hidden="true" />
                Reveal
              </button>
            </div>

            {/* The back, pre-rotated so it faces the reader once the card turns. */}
            <div className="col-start-1 row-start-1 flex min-h-64 flex-col justify-between gap-5 rounded-2xl border border-black/8 bg-white p-6 shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-8 dark:border-white/14.5 dark:bg-zinc-900">
              <div className="flex flex-col gap-4">
                <span className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
                  The answer
                </span>
                <p className="flex items-start gap-2.5 rounded-xl bg-emerald-50 px-4 py-3.5 text-lg leading-relaxed font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                  <Check className="mt-1 size-5 shrink-0" aria-hidden="true" />
                  {card.options[card.correctIndex]}
                </p>
                {card.explanation && (
                  <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {card.explanation}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                <p className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
                  How did that go?
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {REVIEW_GRADES.map((option, slot) => (
                    <button
                      key={option.grade}
                      type="button"
                      onClick={() => grade(option.grade)}
                      disabled={pending}
                      title={option.hint}
                      className={`flex flex-col items-start gap-0.5 rounded-xl border-2 px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${GRADE_TONE[option.grade]}`}
                    >
                      <span className="flex w-full items-center justify-between gap-1 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {option.label}
                        <kbd className="rounded bg-black/8 px-1 text-[10px] font-normal text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                          {slot + 1}
                        </kbd>
                      </span>
                      <span className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {humanInterval(nextInterval(card, option.grade))}
                      </span>
                    </button>
                  ))}
                </div>

                {/* On the first two reviews SM-2 fixes the gap at one day and then six, and the
                    grade moves the ease instead. Three buttons reading "in 6 days" looks like a
                    bug unless somebody says otherwise, so somebody does. */}
                {card.reps < 2 && (
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    The first two gaps are fixed at a day and then six. Your answer sets the
                    pace after that.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Shortcuts said once, quietly, under the card — rather than a chip on every button
          competing with the intervals, which are what somebody is actually reading. */}
      <p className="hidden text-center text-xs text-zinc-400 sm:block">
        <kbd className="rounded bg-black/8 px-1.5 py-0.5 dark:bg-white/10">space</kbd> to reveal ·{' '}
        <kbd className="rounded bg-black/8 px-1.5 py-0.5 dark:bg-white/10">1</kbd>–
        <kbd className="rounded bg-black/8 px-1.5 py-0.5 dark:bg-white/10">4</kbd> to grade
      </p>
    </div>
  )
}

function Progress({ done, total }: { done: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)

  return (
    <div className="flex items-center gap-3">
      <Mascot pose="study" size="sm" bob />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-medium text-zinc-950 dark:text-zinc-50 tabular-nums">
            {total - done} left
          </span>
          <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
            {done} of {total} done
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10"
          role="progressbar"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Cards reviewed"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </div>
  )
}

/** The end of a session, which should feel like one. */
function DeckCleared({ reviewed }: { reviewed: number }) {
  const finished = reviewed > 0

  return (
    <div className={`${cardClass} flex flex-col items-center gap-4 py-12 text-center`}>
      <Mascot pose={finished ? 'trophy' : 'searching'} size="xl" bob />

      <div className="flex flex-col items-center gap-1.5">
        {finished && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Deck cleared
          </span>
        )}
        <p className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
          {finished ? `${reviewed} card${reviewed === 1 ? '' : 's'} reviewed` : 'Nothing due'}
        </p>
        <p className="max-w-sm text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
          {finished
            ? 'Each one comes back exactly when it is due — that spacing is what turns them into recall. Nothing more to do today.'
            : 'Save questions from a round and they will appear here on schedule.'}
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/arena" className={secondaryButtonClass}>
          Back to the arena
        </Link>
        {finished && (
          <Link href="/arena/achievements" className={secondaryButtonClass}>
            See your badges
          </Link>
        )}
      </div>
    </div>
  )
}
