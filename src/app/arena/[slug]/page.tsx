import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Trophy } from 'lucide-react'

import { startQuizSession } from '@/app/actions/quiz'
import { Leaderboard } from '@/components/quiz/leaderboard'
import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { Pagination } from '@/components/pagination'
import { getDomainBySlug, getLeaderboardPage, getRank, getStanding } from '@/lib/queries/quiz'
import {
  accuracy,
  displayRating,
  formatDuration,
  isProvisional,
  meanSeconds,
  nextTier,
  PROVISIONAL_UNTIL,
  tierFor,
} from '@/lib/quiz'
import { cardClass, primaryButton, secondaryButtonClass } from '@/lib/ui'

const ROUND_SIZES = [5, 10, 20]

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const domain = await getDomainBySlug(slug)
  if (!domain) return { title: 'Quiz Arena' }

  return {
    title: `${domain.name} — Quiz Arena`,
    description: `Practise ${domain.name} questions at your own pace and see where you stand.`,
  }
}

// The params promise is passed down rather than awaited here: awaiting it in the page body
// would make the whole route request-scoped and stop the shell prerendering.
type Search = { page?: string }

export default function DomainPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Search>
}) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <DomainBody params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function DomainBody({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Search>
}) {
  const { slug } = await params
  const search = await searchParams
  const domain = await getDomainBySlug(slug)
  if (!domain) notFound()

  const [profile, standing, board, rank] = await Promise.all([
    getCurrentProfile(),
    getStanding(domain.id),
    getLeaderboardPage(domain.id, Number(search.page ?? '1')),
    getRank(domain.id),
  ])

  const tier = standing ? tierFor(standing.rating) : null
  const upcoming = standing ? nextTier(standing.rating) : null

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link href="/arena" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Arena
        </Link>
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">{domain.name}</h1>
        <p className="text-zinc-500 dark:text-zinc-400">
          {domain.questionCount} questions in the bank.
        </p>
      </div>

      {!profile ? (
        <div className={`${cardClass} flex items-center gap-4`}>
          <Mascot pose="idle" size="lg" bob />
          <div className="flex flex-col items-start gap-3">
          <p className="text-zinc-600 dark:text-zinc-300">
            Sign in to play and to be rated. Your progress is kept per domain.
          </p>
          <Link href={`/login?next=/arena/${slug}`} className={primaryButton('lg')}>
            Sign in
          </Link>
          </div>
        </div>
      ) : (
        <>
          {standing && tier && (
            <div className={`${cardClass} flex flex-col gap-4`}>
              <div className="flex items-start gap-4">
                <Mascot
                  pose={standing.currentStreak >= 3 ? 'streak' : tier.name === 'Foundation' ? 'idle' : 'hero'}
                  size="lg"
                  bob
                />
                <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-3xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {displayRating(standing.rating)}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tier.className}`}>
                  {tier.name}
                </span>
                {/* A rating from a handful of answers is still mostly noise, and saying so is
                    kinder than letting somebody read too much into it. */}
                {isProvisional(standing.solved) && (
                  <span className="text-xs text-zinc-400">
                    provisional — {PROVISIONAL_UNTIL - standing.solved} more to place
                  </span>
                )}
              </div>

              <p className="text-sm text-zinc-500 dark:text-zinc-400">{tier.blurb}</p>

              {upcoming && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{upcoming.pointsAway} points to {upcoming.tier.name}</span>
                    <span className="tabular-nums">{upcoming.tier.min}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{
                        width: `${Math.max(4, Math.min(100, Math.round((standing.rating / upcoming.tier.min) * 100)))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Solved" value={String(standing.solved)} />
                <Stat label="Accuracy" value={`${accuracy(standing.correct, standing.solved)}%`} />
                <Stat label="Best streak" value={String(standing.bestStreak)} />
                <Stat
                  label="Pace"
                  value={`${meanSeconds(standing.totalMs, standing.solved) ?? '—'}s`}
                  sub="per question"
                />
                {rank && <Stat label="Rank" value={`#${rank}`} />}
              </dl>
                </div>
              </div>
            </div>
          )}

          <form action={startQuizSession} className={`${cardClass} flex flex-col gap-3`}>
            <input type="hidden" name="exam_category_id" value={domain.id} />
            <p className="font-medium text-zinc-950 dark:text-zinc-50">Start a round</p>
            <div className="flex flex-wrap items-center gap-2">
              {ROUND_SIZES.map((size, index) => (
                <label
                  key={size}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/8 px-3 py-1.5 text-sm has-checked:border-accent has-checked:bg-accent/5 dark:border-white/14.5"
                >
                  <input
                    type="radio"
                    name="count"
                    value={size}
                    defaultChecked={index === 1}
                    className="accent-accent"
                  />
                  {size} questions
                </label>
              ))}
            </div>
            <button type="submit" className={`${primaryButton('lg')} w-fit`}>
              Play
            </button>
          </form>
        </>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-medium text-zinc-950 dark:text-zinc-50">
          <Trophy className="size-4 text-accent" aria-hidden="true" />
          Leaderboard
        </h2>

        <Leaderboard
          rows={board.rows}
          currentUserId={profile?.id}
          currentRank={rank}
          startRank={board.offset + 1}
        />

        {board.totalPages > 1 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
              {board.total} rated player{board.total === 1 ? '' : 's'}
            </p>
            <Pagination
              currentPage={board.page}
              totalPages={board.totalPages}
              basePath={`/arena/${slug}`}
            />
          </div>
        )}
      </div>
    </>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs tracking-wide text-zinc-400 uppercase">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">{value}</dd>
      {sub && <p className="text-xs text-zinc-400">{sub}</p>}
    </div>
  )
}
