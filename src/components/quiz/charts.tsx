import type { SeriesPoint } from '@/lib/queries/arena'

/**
 * Charts for the Arena, drawn as inline SVG.
 *
 * No charting library: these are three small, static figures and a library would be 100KB+
 * gzipped before drawing anything, for an audience largely on budget Android over mobile data.
 * The same reasoning that ruled out three.js for the mascot. Rendered on the server, so they
 * cost no client JavaScript at all.
 *
 * ## The colour is computed, not chosen
 *
 * Correct/incorrect is the obvious green-and-red, and green-and-red is the one pair that must
 * not be used: measured with the palette validator it separates by ΔE 4.1 under deuteranopia,
 * far below the floor, so roughly one man in twelve would see two identical slices. Blue
 * #0b6bcb against red #d03b3b passes every check on both the light and dark card surfaces —
 * lightness band, chroma, CVD separation (ΔE 22.4 worst case), normal-vision separation and
 * 3:1 contrast.
 *
 * Colour never carries the meaning alone regardless: every slice and series is labelled.
 */

/** Validated pair — see the note above before changing either value. */
export const CORRECT_COLOR = '#0b6bcb'
export const INCORRECT_COLOR = '#d03b3b'

function EmptyPlot({ message }: { message: string }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-lg bg-black/[.02] text-sm text-zinc-400 dark:bg-white/[.03]">
      {message}
    </div>
  )
}

/**
 * Accuracy over time.
 *
 * A single series, so no legend — the heading names it. Days with no answers are drawn as
 * gaps rather than joined through, because a line that bridges an empty Tuesday claims
 * practice that did not happen.
 */
export function AccuracyOverTime({ points }: { points: SeriesPoint[] }) {
  const played = points.filter((p) => p.answered > 0)
  if (played.length === 0) {
    return <EmptyPlot message="No answers yet — play a round and this fills in." />
  }

  const width = 320
  const height = 120
  const pad = { top: 8, right: 8, bottom: 18, left: 26 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom

  const x = (i: number) =>
    pad.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW)
  const y = (value: number) => pad.top + plotH - (value / 100) * plotH

  // Segments, so an empty day breaks the line instead of being interpolated across.
  const segments: string[] = []
  let current: string[] = []
  points.forEach((point, index) => {
    if (point.answered === 0) {
      if (current.length > 1) segments.push(current.join(' '))
      current = []
      return
    }
    current.push(`${current.length === 0 ? 'M' : 'L'}${x(index)},${y(point.accuracy)}`)
  })
  if (current.length > 1) segments.push(current.join(' '))

  const last = played[played.length - 1]
  const lastIndex = points.findIndex((p) => p.day === last.day)

  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-32 w-full"
        role="img"
        aria-label={`Accuracy over the last ${points.length} days, most recently ${last.accuracy} percent`}
      >
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            {/* Recessive grid — present enough to read a value against, quiet enough not to
                compete with the data. */}
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="currentColor"
              strokeWidth="1"
              className="text-black/8 dark:text-white/10"
            />
            <text x="0" y={y(tick) + 3} className="fill-zinc-400 text-[9px]">
              {tick}%
            </text>
          </g>
        ))}

        {segments.map((d, index) => (
          <path
            key={index}
            d={d}
            fill="none"
            stroke={CORRECT_COLOR}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Only the latest point is marked and labelled. A number on every point is noise. */}
        {lastIndex >= 0 && (
          <>
            <circle cx={x(lastIndex)} cy={y(last.accuracy)} r="4" fill={CORRECT_COLOR} />
            <circle cx={x(lastIndex)} cy={y(last.accuracy)} r="4" fill="none" stroke="white" strokeWidth="2" className="dark:stroke-zinc-900" />
          </>
        )}
      </svg>

      <figcaption className="flex justify-between text-[10px] text-zinc-400">
        <span>{formatDay(points[0]?.day)}</span>
        <span>Today</span>
      </figcaption>
    </figure>
  )
}

/**
 * Correct against incorrect, as a ring.
 *
 * Two slices with a headline number in the middle: the number is what anyone actually reads,
 * and the ring gives it a shape. Both slices are labelled below with their counts, so the
 * colours are a second encoding rather than the only one.
 */
export function AccuracyDonut({ correct, incorrect }: { correct: number; incorrect: number }) {
  const total = correct + incorrect
  if (total === 0) return <EmptyPlot message="No answers yet." />

  const percent = Math.round((correct / total) * 100)
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const correctLength = (correct / total) * circumference
  // A 2px gap between the two fills, per the mark spec, so they never bleed into each other.
  const gap = 2

  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="relative">
        <svg
          viewBox="0 0 110 110"
          className="size-32"
          role="img"
          aria-label={`${percent} percent correct: ${correct} right, ${incorrect} wrong`}
        >
          <g transform="rotate(-90 55 55)">
            <circle cx="55" cy="55" r={radius} fill="none" stroke={INCORRECT_COLOR} strokeWidth="12" />
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke={CORRECT_COLOR}
              strokeWidth="12"
              strokeDasharray={`${Math.max(correctLength - gap, 0)} ${circumference}`}
              strokeLinecap="butt"
            />
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl leading-none font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {percent}%
          </span>
          <span className="text-[10px] text-zinc-400">overall</span>
        </div>
      </div>

      <figcaption className="flex gap-4 text-xs">
        <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
          <span className="size-2 rounded-full" style={{ background: CORRECT_COLOR }} aria-hidden="true" />
          Correct <strong className="tabular-nums">{correct}</strong>
        </span>
        <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
          <span className="size-2 rounded-full" style={{ background: INCORRECT_COLOR }} aria-hidden="true" />
          Incorrect <strong className="tabular-nums">{incorrect}</strong>
        </span>
      </figcaption>
    </figure>
  )
}

/**
 * Where the rating has been.
 *
 * Scaled to its own range rather than to zero: a rating moves within a few hundred points of
 * 1200, and anchoring the axis at zero would flatten every real change into a straight line.
 * The range is stated underneath so the shape cannot be mistaken for a bigger swing than it is.
 */
export function RatingTrend({ points }: { points: SeriesPoint[] }) {
  const rated = points.filter((p) => p.rating !== null) as (SeriesPoint & { rating: number })[]
  if (rated.length === 0) return <EmptyPlot message="No rated answers yet." />

  const width = 320
  const height = 90
  const pad = 8
  const values = rated.map((p) => p.rating)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(max - min, 20)

  const x = (i: number) =>
    pad + (rated.length === 1 ? (width - pad * 2) / 2 : (i / (rated.length - 1)) * (width - pad * 2))
  const y = (value: number) => pad + (1 - (value - min) / span) * (height - pad * 2)

  const line = rated.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.rating)}`).join(' ')
  const area = `${line} L${x(rated.length - 1)},${height} L${x(0)},${height} Z`
  const latest = rated[rated.length - 1].rating

  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full"
        role="img"
        aria-label={`Rating trend, now ${Math.round(latest)}`}
      >
        <defs>
          <linearGradient id="ratingFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CORRECT_COLOR} stopOpacity="0.18" />
            <stop offset="100%" stopColor={CORRECT_COLOR} stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={area} fill="url(#ratingFill)" />
        <path d={line} fill="none" stroke={CORRECT_COLOR} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={x(rated.length - 1)} cy={y(latest)} r="4" fill={CORRECT_COLOR} />
        <circle cx={x(rated.length - 1)} cy={y(latest)} r="4" fill="none" stroke="white" strokeWidth="2" className="dark:stroke-zinc-900" />
      </svg>

      <figcaption className="flex justify-between text-[10px] text-zinc-400 tabular-nums">
        <span>low {Math.round(min)}</span>
        <span>now {Math.round(latest)}</span>
        <span>high {Math.round(max)}</span>
      </figcaption>
    </figure>
  )
}

function formatDay(day?: string): string {
  if (!day) return ''
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}
