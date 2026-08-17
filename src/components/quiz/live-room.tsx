'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { Check, Crown, Radio, Users, X } from 'lucide-react'

import {
  advanceLive,
  answerLive,
  endLive,
  getLiveState,
  getStandings,
  type LiveStanding,
  type LiveState,
} from '@/app/actions/live-quiz'
import { createClient } from '@/lib/supabase/client'
import { cardClass, primaryButton, secondaryButtonClass } from '@/lib/ui'

type Answered = { isCorrect: boolean; correctIndex: number; points: number } | null

/**
 * A live room, driven by the database row rather than by a timer in any one browser.
 *
 * Synchronisation is the whole problem, and the answer is that there is exactly one source of
 * truth: the `live_quizzes` row. The host advancing it is a single UPDATE; Realtime pushes that
 * to every screen; every screen then asks the server what it should be showing. No client ever
 * tells another client anything, so a slow or hostile browser can desynchronise only itself.
 *
 * The countdown here is drawn from the room's `deadline`, which is a server timestamp — so all
 * the clocks agree to within one round trip, and a browser whose system clock is wrong is
 * corrected on every state change rather than drifting all game.
 *
 * A poll runs alongside the subscription. Realtime is very good but it is a websocket over
 * somebody's mobile connection, and a quiz that silently stops advancing is worse than one
 * that occasionally advances a second late.
 */
export function LiveRoom({ quizId, initialState }: { quizId: string; initialState: LiveState }) {
  const [state, setState] = useState<LiveState>(initialState)
  const [standings, setStandings] = useState<LiveStanding[]>([])
  const [answered, setAnswered] = useState<Answered>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [, startTransition] = useTransition()
  const submitting = useRef(false)

  const refresh = useCallback(async () => {
    const [next, board] = await Promise.all([getLiveState(quizId), getStandings(quizId)])
    if (next) {
      setState((prior) => {
        // A new question: clear whatever the last one left on screen.
        if (prior.currentIndex !== next.currentIndex) {
          setAnswered(null)
          setChosen(null)
        }
        return next
      })
    }
    setStandings(board)
  }, [quizId])

  useEffect(() => {
    void refresh()

    const supabase = createClient()
    const channel = supabase
      .channel(`live:${quizId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'live_quizzes', filter: `id=eq.${quizId}` },
        () => void refresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_participants', filter: `quiz_id=eq.${quizId}` },
        () => void refresh()
      )
      .subscribe()

    // The safety net described above.
    const poll = setInterval(() => void refresh(), 4000)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(poll)
    }
  }, [quizId, refresh])

  // Countdown, recomputed from the server deadline rather than counted down locally.
  const [remaining, setRemaining] = useState<number | null>(null)
  useEffect(() => {
    if (!state.deadline || state.status !== 'running') {
      setRemaining(null)
      return
    }
    const tick = () => {
      const left = new Date(state.deadline!).getTime() - Date.now()
      setRemaining(Math.max(0, Math.ceil(left / 1000)))
    }
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [state.deadline, state.status])

  function choose(index: number) {
    if (answered || submitting.current || state.alreadyAnswered) return
    submitting.current = true
    setChosen(index)

    startTransition(async () => {
      try {
        const outcome = await answerLive(quizId, index)
        if (outcome) setAnswered(outcome)
        await refresh()
      } finally {
        submitting.current = false
      }
    })
  }

  const expired = remaining === 0

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">{state.title}</h1>
          <p className="flex items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Radio className="size-4 text-accent" aria-hidden="true" />
              Code <strong className="font-mono tracking-widest">{state.code}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden="true" />
              {state.participantCount}
            </span>
          </p>
        </div>

        {state.isHost && state.status !== 'ended' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startTransition(async () => { await advanceLive(quizId); await refresh() })}
              className={primaryButton('lg')}
            >
              {state.status === 'lobby'
                ? 'Start'
                : state.currentIndex + 1 >= state.total
                  ? 'Finish'
                  : 'Next question'}
            </button>
            <button
              type="button"
              onClick={() => startTransition(async () => { await endLive(quizId); await refresh() })}
              className={secondaryButtonClass}
            >
              End
            </button>
          </div>
        )}
      </div>

      {state.status === 'lobby' && (
        <div className={`${cardClass} flex flex-col items-center gap-2 py-10 text-center`}>
          <p className="text-lg font-medium text-zinc-950 dark:text-zinc-50">Waiting to start</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Share the code <strong className="font-mono tracking-widest">{state.code}</strong> —{' '}
            {state.total} questions, {state.secondsPerQuestion}s each.
          </p>
          {state.isHost && (
            <p className="text-sm text-zinc-400">You are the host. Press Start when everyone is in.</p>
          )}
        </div>
      )}

      {state.status === 'running' && state.stem && (
        <>
          <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
            <span>
              Question {state.currentIndex + 1} of {state.total}
            </span>
            <span className="flex items-center gap-3">
              <span>{state.answeredCount}/{state.participantCount} answered</span>
              <span
                className={`tabular-nums font-semibold ${
                  remaining !== null && remaining <= 5 ? 'text-red-600' : 'text-zinc-950 dark:text-zinc-50'
                }`}
              >
                {remaining ?? '—'}s
              </span>
            </span>
          </div>

          <div className={`${cardClass} flex flex-col gap-4`}>
            <p className="text-lg leading-relaxed text-zinc-950 dark:text-zinc-50">{state.stem}</p>

            <ul className="flex flex-col gap-2">
              {(state.options ?? []).map((option, index) => {
                const isChosen = chosen === index
                const isRight = answered?.correctIndex === index
                const locked = Boolean(answered) || state.alreadyAnswered || expired

                const style = !answered
                  ? isChosen
                    ? 'border-accent bg-accent/5'
                    : 'border-black/8 hover:border-accent/50 dark:border-white/14.5'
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
                      disabled={locked}
                      className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-default ${style}`}
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-semibold">
                        {String.fromCharCode(65 + index)}
                      </span>
                      <span className="flex-1 text-sm">{option}</span>
                      {answered && isRight && <Check className="size-4 text-emerald-600" />}
                      {answered && isChosen && !isRight && <X className="size-4 text-red-600" />}
                    </button>
                  </li>
                )
              })}
            </ul>

            {answered && (
              <p className="text-sm font-medium">
                {answered.isCorrect ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Correct — {answered.points} points
                  </span>
                ) : (
                  <span className="text-red-700 dark:text-red-400">Not this time</span>
                )}
              </p>
            )}

            {!answered && (state.alreadyAnswered || expired) && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {expired ? 'Time is up — waiting for the host.' : 'Answer locked in.'}
              </p>
            )}
          </div>
        </>
      )}

      {state.status === 'ended' && (
        <div className={`${cardClass} py-8 text-center`}>
          <p className="text-lg font-medium text-zinc-950 dark:text-zinc-50">That is the lot</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Final standings below.</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-medium text-zinc-950 dark:text-zinc-50">
          {state.status === 'ended' ? 'Final standings' : 'Standings'}
        </h2>
        {standings.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Nobody has scored yet.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {standings.map((row, index) => (
              <li key={row.userId} className={`${cardClass} flex items-center gap-3 p-3`}>
                <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-zinc-400">
                  {index + 1}
                </span>
                {index === 0 && state.status === 'ended' && (
                  <Crown className="size-4 shrink-0 text-amber-500" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1 truncate text-sm text-zinc-950 dark:text-zinc-50">
                  {row.displayName ?? 'Anonymous'}
                </span>
                <span className="shrink-0 text-xs text-zinc-400">{row.correct} correct</span>
                <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {row.score}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
