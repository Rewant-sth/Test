'use client'

import { useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import { timeRemaining } from '@/lib/streams'

/**
 * A live countdown to an instant.
 *
 * Shared by the stream strip and the featured event bar — the two places on the landing page
 * with a time worth counting to. It takes an instant rather than a stream or an event,
 * because the counting has nothing to do with what is being counted to.
 *
 * The first render deliberately shows placeholders. A clock cannot be server-rendered: the
 * server's second and the browser's are never the same one, and React answers a mismatch by
 * throwing the subtree away and rebuilding it. `--` in boxes of the same size means nothing
 * shifts and nothing is discarded — the digits simply arrive.
 */

/**
 * One clock for every countdown on the page.
 *
 * `useSyncExternalStore` rather than state set from an effect: this is external, changing
 * data, and it is the hook built for exactly that — it also provides the server snapshot that
 * keeps hydration honest. The snapshot is cached in a module variable because getSnapshot
 * must return the same value between ticks; returning Date.now() straight would re-render
 * forever.
 *
 * The tick is aligned to the next whole second, so digits change when the clock does rather
 * than drifting by however long the mount took.
 */
let currentTime = 0

function subscribe(onChange: () => void) {
  const tick = () => {
    currentTime = Date.now()
    onChange()
  }

  tick()

  let interval: ReturnType<typeof setInterval>
  const timeout = setTimeout(() => {
    tick()
    interval = setInterval(tick, 1000)
  }, 1000 - (Date.now() % 1000))

  return () => {
    clearTimeout(timeout)
    clearInterval(interval)
  }
}

function useNow(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => currentTime || null,
    // Null on the server: a clock cannot be prerendered, and pretending otherwise is what
    // makes React discard the subtree on hydration.
    () => null
  )
}

const TONE = {
  /** On a light surface. */
  light: {
    box: 'bg-black/[.06] text-zinc-950 dark:bg-white/[.1] dark:text-zinc-50',
    label: 'text-zinc-500 dark:text-zinc-400',
    starting: 'text-zinc-950 dark:text-zinc-50',
  },
  /** On the dark featured-event bar, where zinc-500 labels would disappear. */
  dark: {
    box: 'bg-white/15 text-white',
    label: 'text-white/60',
    starting: 'text-white',
  },
} as const

export function Countdown({
  startsAt,
  tone = 'light',
  startingLabel = 'Starting now',
}: {
  startsAt: string
  tone?: keyof typeof TONE
  startingLabel?: string
}) {
  const now = useNow()
  const styles = TONE[tone]

  const remaining = now === null ? null : timeRemaining(startsAt, now)

  if (remaining && remaining.days + remaining.hours + remaining.minutes + remaining.seconds === 0) {
    return <span className={`text-sm font-medium ${styles.starting}`}>{startingLabel}</span>
  }

  // Days only earn a slot once there is at least one. Before mount we assume they are
  // needed, because dropping a box after hydration is the shift this is avoiding.
  const units =
    remaining === null
      ? [
          { key: 'days', value: null, label: 'days' },
          { key: 'hours', value: null, label: 'hrs' },
          { key: 'minutes', value: null, label: 'min' },
          { key: 'seconds', value: null, label: 'sec' },
        ]
      : [
          ...(remaining.days > 0
            ? [
                {
                  key: 'days',
                  value: remaining.days,
                  label: remaining.days === 1 ? 'day' : 'days',
                },
              ]
            : []),
          { key: 'hours', value: remaining.hours, label: 'hrs' },
          { key: 'minutes', value: remaining.minutes, label: 'min' },
          { key: 'seconds', value: remaining.seconds, label: 'sec' },
        ]

  return (
    <div className="flex items-start gap-2" role="timer" aria-live="off">
      {units.map((unit) => (
        <div key={unit.key} className="flex flex-col items-center">
          <div
            className={`relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg text-lg font-semibold tabular-nums sm:h-12 sm:w-12 sm:text-xl ${styles.box}`}
          >
            {unit.value === null ? (
              <span className="opacity-40">--</span>
            ) : (
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={unit.value}
                  initial={{ y: '-100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: '100%', opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="absolute"
                >
                  {String(unit.value).padStart(2, '0')}
                </motion.span>
              </AnimatePresence>
            )}
          </div>
          <span
            className={`mt-1 text-[10px] font-medium tracking-wide uppercase ${styles.label}`}
          >
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  )
}
