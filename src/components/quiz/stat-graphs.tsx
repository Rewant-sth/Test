import { CORRECT_COLOR, INCORRECT_COLOR } from '@/components/quiz/charts'
import type { SeriesPoint } from '@/lib/queries/arena'

/**
 * The four headline numbers, each drawn rather than stated.
 *
 * A number tells you where you are; a shape tells you which way you are going, and that is the
 * thing that brings somebody back tomorrow. Each of these keeps its number at full size — the
 * drawing is context around it, never a replacement for it, because a chart nobody can read a
 * value off is decoration.
 *
 * Everything here is a handful of divs and one small SVG. No canvas, no library, no client
 * JavaScript.
 *
 * ## No icons, and a hue per card
 *
 * The icons went because they were saying nothing: a flame beside the word "streak", a trophy
 * beside "rank". Four of them in a row read as a toolbar, and each one stole horizontal space
 * from the number that is the actual content.
 *
 * What tells the cards apart instead is colour — a wash across each card and, crucially, the
 * card's own data mark in the same hue, so the tint reads as belonging to that stat rather
 * than as decoration sprayed on afterwards. The washes sit at ~10% so the card is still a
 * white card; the marks are the 600 steps, which clear 3:1 against it.
 *
 * The accuracy card keeps the validated blue/red of its donut and takes an indigo wash, which
 * agrees with its "right" arc and makes the red one read harder. The other three are amber,
 * emerald and violet — four hues nobody will mistake for each other, and none of them carrying
 * meaning across cards, because these are four separate single-series charts, not one series
 * split four ways.
 */

const TONES = {
  amber: 'from-amber-500/[0.12] via-amber-500/[0.04] to-transparent dark:from-amber-400/[0.16]',
  indigo: 'from-indigo-500/[0.12] via-indigo-500/[0.04] to-transparent dark:from-indigo-400/[0.16]',
  emerald: 'from-emerald-500/[0.12] via-emerald-500/[0.04] to-transparent dark:from-emerald-400/[0.16]',
  violet: 'from-violet-500/[0.12] via-violet-500/[0.04] to-transparent dark:from-violet-400/[0.16]',
} as const

function StatCard({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-black/8 bg-white bg-gradient-to-br p-6 dark:border-white/14.5 dark:bg-zinc-900 ${TONES[tone]}`}
    >
      {children}
    </div>
  )
}

function Header({ value, label }: { value: string; label: string }) {
  // An em dash set at heading weight is a filled black rectangle, which reads as a data mark
  // rather than as "nothing here yet". Placeholders get placeholder ink.
  const isPlaceholder = value === '—'

  return (
    <div className="flex items-baseline gap-2">
      <span
        className={`text-2xl leading-none font-semibold tabular-nums ${
          isPlaceholder ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-950 dark:text-zinc-50'
        }`}
      >
        {value}
      </span>
      <span className="text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
    </div>
  )
}

/** Seven days of play, one column each. Height carries volume, fill carries "did you show up". */
export function StreakGraph({ series, streak }: { series: SeriesPoint[]; streak: number }) {
  const week = series.slice(-7)
  const most = Math.max(1, ...week.map((d) => d.answered))

  return (
    <StatCard tone="amber">
      <Header value={String(streak)} label="day streak" />

      <div className="flex items-end gap-1.5" role="img" aria-label="Answers on each of the last seven days">
        {week.map((day) => {
          const played = day.answered > 0
          return (
            <div key={day.day} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`w-full rounded-sm ${played ? 'bg-amber-600 dark:bg-amber-400' : 'bg-black/8 dark:bg-white/10'}`}
                // A floor of 3px so a day with nothing is still a visible tick rather than a
                // gap the eye reads as missing data.
                style={{ height: `${played ? Math.max(6, (day.answered / most) * 28) : 3}px` }}
              />
              <span className="text-[9px] text-zinc-400">
                {new Date(`${day.day}T00:00:00Z`).toLocaleDateString('en-GB', {
                  weekday: 'narrow',
                  timeZone: 'UTC',
                })}
              </span>
            </div>
          )
        })}
      </div>
    </StatCard>
  )
}

/** Accuracy as a ring, with the split labelled underneath so colour is never the only cue. */
export function AccuracyGraph({ correct, solved }: { correct: number; solved: number }) {
  const incorrect = Math.max(0, solved - correct)
  const percent = solved === 0 ? 0 : Math.round((correct / solved) * 100)
  const radius = 26
  const circumference = 2 * Math.PI * radius
  const filled = solved === 0 ? 0 : (correct / solved) * circumference

  return (
    <StatCard tone="indigo">
      <Header value={`${percent}%`} label="accuracy" />

      <div className="flex items-center gap-3">
        <svg viewBox="0 0 64 64" className="size-16 shrink-0" role="img" aria-label={`${percent} percent correct`}>
          <g transform="rotate(-90 32 32)">
            <circle cx="32" cy="32" r={radius} fill="none" stroke={INCORRECT_COLOR} strokeWidth="8" opacity={solved === 0 ? 0.15 : 1} />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={CORRECT_COLOR}
              strokeWidth="8"
              strokeDasharray={`${Math.max(filled - 2, 0)} ${circumference}`}
            />
          </g>
        </svg>

        <dl className="flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: CORRECT_COLOR }} aria-hidden="true" />
            <dt className="text-zinc-500 dark:text-zinc-400">Right</dt>
            <dd className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">{correct}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: INCORRECT_COLOR }} aria-hidden="true" />
            <dt className="text-zinc-500 dark:text-zinc-400">Wrong</dt>
            <dd className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">{incorrect}</dd>
          </div>
        </dl>
      </div>
    </StatCard>
  )
}

/** How much of the bank has been met — the one stat with a natural ceiling to draw against. */
export function AnsweredGraph({ solved, bankSize }: { solved: number; bankSize: number }) {
  const percent = bankSize === 0 ? 0 : Math.min(100, Math.round((solved / bankSize) * 100))

  return (
    <StatCard tone="emerald">
      <Header value={String(solved)} label="answered" />

      <div className="flex flex-col gap-1.5">
        <span className="h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <span
            className="block h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
            style={{ width: `${Math.max(percent, 2)}%` }}
          />
        </span>
        <span className="text-xs tabular-nums text-zinc-400">
          {percent}% of {bankSize} in this bank
        </span>
      </div>
    </StatCard>
  )
}

/**
 * Rank as a position on the field rather than a bare number.
 *
 * "#4" means nothing without knowing how many are behind you, so the marker sits on a bar of
 * everyone rated — and somebody not yet placed sees how far off placing they are instead of a
 * dash.
 */
export function RankGraph({
  rank,
  ratedPlayers,
  solved,
}: {
  rank: number | null
  ratedPlayers: number
  solved: number
}) {
  const toPlace = Math.max(0, 20 - solved)
  // Rank 1 sits at the right-hand end: further along the bar is better.
  const position = rank && ratedPlayers > 1 ? ((ratedPlayers - rank) / (ratedPlayers - 1)) * 100 : 0

  return (
    <StatCard tone="violet">
      <Header value={rank ? `#${rank}` : '—'} label={rank ? `of ${ratedPlayers}` : 'unranked'} />

      {rank ? (
        <div className="flex flex-col gap-1.5">
          <div className="relative h-2 rounded-full bg-gradient-to-r from-black/8 to-violet-600/40 dark:from-white/10 dark:to-violet-400/40">
            <span
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-violet-600 shadow dark:border-zinc-900 dark:bg-violet-400"
              style={{ left: `${position}%` }}
              aria-hidden="true"
            />
          </div>
          <span className="text-xs tabular-nums text-zinc-400">{ratedPlayers - rank} behind you</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className="h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
            <span
              className="block h-full rounded-full bg-violet-600 dark:bg-violet-400"
              style={{ width: `${Math.max(Math.round((Math.min(solved, 20) / 20) * 100), 2)}%` }}
            />
          </span>
          <span className="text-xs tabular-nums text-zinc-400">
            {toPlace} more answer{toPlace === 1 ? '' : 's'} to place
          </span>
        </div>
      )}
    </StatCard>
  )
}
