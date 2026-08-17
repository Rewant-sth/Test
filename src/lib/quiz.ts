/**
 * Presentation rules for the arena. The rating itself is computed in the database — see
 * `quiz_submit_answer` — because a rating a client could influence is not a rating.
 */

/**
 * The visible path.
 *
 * A bare number tells somebody nothing about whether they are ready for an exam, and "no fixed
 * timeline" makes that worse: without a syllabus week to be on, there is no other sense of
 * progress. Tiers give the number a meaning and a next step — the thing to beat is always in
 * sight, and it is never more than a few hundred points away.
 */
export type Tier = {
  name: string
  min: number
  blurb: string
  /** Tailwind classes for the badge. Kept here so every surface renders a tier identically. */
  className: string
}

export const TIERS: Tier[] = [
  {
    name: 'Foundation',
    min: 0,
    blurb: 'Building the basics. Focus on definitions and standard values.',
    className: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
  },
  {
    name: 'Developing',
    min: 1100,
    blurb: 'The fundamentals are landing. Push into calculation-heavy topics.',
    className: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  },
  {
    name: 'Exam-ready',
    min: 1350,
    blurb: 'Around the level a real paper asks for. Work on speed and accuracy together.',
    className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    name: 'Strong',
    min: 1600,
    blurb: 'Comfortably above the paper. Hunt the topics you still miss.',
    className: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    name: 'Elite',
    min: 1850,
    blurb: 'Top of the arena. Keep the streak and help others.',
    className: 'bg-accent text-accent-foreground',
  },
]

export function tierFor(rating: number): Tier {
  // Walk down so the highest matching tier wins.
  return [...TIERS].reverse().find((tier) => rating >= tier.min) ?? TIERS[0]
}

/** The next tier and the points still needed, or null at the top. */
export function nextTier(rating: number): { tier: Tier; pointsAway: number } | null {
  const upcoming = TIERS.find((tier) => tier.min > rating)
  return upcoming ? { tier: upcoming, pointsAway: Math.ceil(upcoming.min - rating) } : null
}

/**
 * How many answers before a rating is worth showing without a caveat.
 *
 * Matches the leaderboard's minimum and the point where K drops in `quiz_submit_answer`: under
 * this, the number is still moving 40 points an answer and describes noise more than ability.
 */
export const PROVISIONAL_UNTIL = 20

export function isProvisional(solved: number): boolean {
  return solved < PROVISIONAL_UNTIL
}

/** Ratings are carried as floats so the maths stays exact; they are only ever shown whole. */
export function displayRating(rating: number): number {
  return Math.round(rating)
}

export function accuracy(correct: number, solved: number): number {
  return solved === 0 ? 0 : Math.round((correct / solved) * 100)
}

/**
 * Mean solve time from the running total.
 *
 * Each sample was capped at two minutes on write (`quiz_cap_ms`), which is what lets a mean
 * stand in for a median here — the cap removes the walked-away-from-the-screen outliers that
 * are the only reason a median would have been more honest, and a mean is the only one of the
 * two that can be maintained without keeping every sample.
 */
export function meanSeconds(totalMs: number, solved: number): number | null {
  if (solved === 0) return null
  return Math.round(totalMs / solved / 100) / 10
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  const seconds = ms / 1000
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
}

/** Grades sent to `flashcard_review`, in SM-2's 0-5 scale. */
export const REVIEW_GRADES = [
  { grade: 1, label: 'Again', hint: 'Forgot it — show me tomorrow' },
  { grade: 3, label: 'Hard', hint: 'Got there, but it was a struggle' },
  { grade: 4, label: 'Good', hint: 'Recalled it correctly' },
  { grade: 5, label: 'Easy', hint: 'Instant — leave it longer' },
] as const
