'use client'

import { useEffect, useState } from 'react'

function parts(msRemaining: number) {
  const totalMinutes = Math.floor(msRemaining / 60_000)
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  }
}

/**
 * Live countdown to an event. Deliberately renders nothing on the server and on the first
 * client pass: "in 3 days" computed at build/request time is stale the moment it is cached,
 * and rendering it on both sides would also mismatch during hydration.
 */
export function EventCountdown({
  startsAt,
  className = '',
  variant = 'default',
}: {
  startsAt: string
  className?: string
  /** `onImage` sits over a photo scrim, where the light card treatment would disappear. */
  variant?: 'default' | 'onImage'
}) {
  const [remaining, setRemaining] = useState<number | null>(null)

  useEffect(() => {
    const target = new Date(startsAt).getTime()
    const tick = () => setRemaining(target - Date.now())

    tick()
    // Minute resolution is all the display shows, but a 30s interval keeps the value from
    // sitting a whole minute behind after a tab wakes up.
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [startsAt])

  if (remaining === null || remaining <= 0) return null

  const { days, hours, minutes } = parts(remaining)
  const blocks: { value: number; label: string }[] = [
    { value: days, label: days === 1 ? 'day' : 'days' },
    { value: hours, label: hours === 1 ? 'hour' : 'hours' },
    { value: minutes, label: minutes === 1 ? 'min' : 'mins' },
  ]

  const onImage = variant === 'onImage'
  const blockClass = onImage
    ? 'border-white/25 bg-white/15'
    : 'border-black/8 bg-white/70 dark:border-white/14.5 dark:bg-zinc-900/70'
  const valueClass = onImage ? 'text-white' : 'text-zinc-950 dark:text-zinc-50'
  const labelClass = onImage ? 'text-white/75' : 'text-zinc-500 dark:text-zinc-400'

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {blocks.map(({ value, label }) => (
        <div
          key={label}
          className={`flex min-w-14 flex-col items-center rounded-lg border px-3 py-1.5 backdrop-blur ${blockClass}`}
        >
          <span className={`text-lg font-semibold tabular-nums ${valueClass}`}>{value}</span>
          <span className={`text-xs ${labelClass}`}>{label}</span>
        </div>
      ))}
    </div>
  )
}
