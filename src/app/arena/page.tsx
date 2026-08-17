import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Sparkles, Trophy } from 'lucide-react'

import { Mascot } from '@/components/quiz/mascot'
import {
  AccuracyGraph,
  AnsweredGraph,
  RankGraph,
  StreakGraph,
} from '@/components/quiz/stat-graphs'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getDashboard, getNeighbourhood, getTimeseries, greeting } from '@/lib/queries/arena'
import { getMyStandings, getQuizDomainPage } from '@/lib/queries/quiz'
import { accuracy, displayRating, tierFor } from '@/lib/quiz'
import { cardClass, primaryButtonClass } from '@/lib/ui'

const DESCRIPTION =
  'Practise Lok Sewa questions at your own pace. Your rating adapts to the questions you beat, so standing reflects what you can do rather than how much time you have spent.'

export const metadata: Metadata = {
  title: 'Quiz Arena',
  description: DESCRIPTION,
  openGraph: { title: 'Quiz Arena', description: DESCRIPTION, url: '/arena' },
}

export default function ArenaPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  )
}

async function Dashboard() {
  const profile = await getCurrentProfile()

  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-4 py-12 text-center`}>
        <Mascot pose="idle" size="xl" bob />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Quiz Arena</h1>
          <p className="max-w-sm text-zinc-500 dark:text-zinc-400">
            Questions come at your level, and your rating moves by how hard they were — not by
            how many you answered.
          </p>
        </div>
        <Link href="/login?next=/arena" className={primaryButtonClass}>
          Sign in to play
        </Link>
      </div>
    )
  }

  const supabase = await createClient()

  // Everything the page needs, in one parallel batch. The onboarding check used to sit above
  // this and be awaited on its own, so every dashboard load paid a full round trip to Tokyo
  // before the four real queries had even started — a serial hop bought nothing, since the
  // redirect works just as well after the batch as before it.
  const [dashboard, domainPage, standings, series, { data: prefs }] = await Promise.all([
    getDashboard(),
    getQuizDomainPage(1),
    getMyStandings(),
    getTimeseries(7),
    supabase.from('quiz_preferences').select('onboarded_at').eq('user_id', profile.id).maybeSingle(),
  ])

  // Asked once, before the first round, so the first bank is the right one. In the page rather
  // than in middleware because it needs a database read, and middleware runs on every asset
  // request in the segment.
  if (!prefs?.onboarded_at) redirect('/arena/start')

  if (!dashboard) return null

  const tier = tierFor(dashboard.rating)
  const goalDone = Math.min(dashboard.todayAnswered, dashboard.dailyGoal)
  const goalLeft = Math.max(0, dashboard.dailyGoal - dashboard.todayAnswered)
  const goalPercent = Math.round((goalDone / Math.max(dashboard.dailyGoal, 1)) * 100)
  const firstName = profile.displayName?.split(' ')[0]

  return (
    <>
      <WhyArena />

      <section className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {greeting()}
              {firstName ? `, ${firstName}` : ''}!
            </h1>
            <p className="mt-1 text-zinc-500 dark:text-zinc-400">
              {dashboard.dayStreak > 1
                ? `${dashboard.dayStreak} days running. Keep it going.`
                : 'Consistency today, success tomorrow.'}
            </p>
          </div>

          <div className={`${cardClass} flex items-center justify-between gap-4`}>
            <div className="flex flex-col gap-1">
              <span className="text-3xl leading-none font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {displayRating(dashboard.rating)}
              </span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">Rating</span>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tier.className}`}>
                {tier.name}
              </span>
              {dashboard.todayAnswered > 0 && (
                <span
                  className={`text-sm font-medium tabular-nums ${
                    dashboard.todayDelta >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {dashboard.todayDelta >= 0 ? '+' : ''}
                  {Math.round(dashboard.todayDelta)} today
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Resume beats restart: the session already knows how far it got, and losing your place
            is the surest way not to come back to it. */}
        {dashboard.resumeSessionId && dashboard.resumeCategorySlug ? (
          <div className={`${cardClass} flex flex-col justify-between gap-4`}>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
                Continue where you left off
              </span>
              <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {dashboard.bestCategoryName ?? 'Your round'}
              </h2>
              <div className="flex items-center gap-3">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{
                      width: `${Math.round(((dashboard.resumeAnswered ?? 0) / Math.max(dashboard.resumeTarget ?? 1, 1)) * 100)}%`,
                    }}
                  />
                </span>
                <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
                  {dashboard.resumeAnswered}/{dashboard.resumeTarget}
                </span>
              </div>
            </div>
            <Link
              href={`/arena/play/${dashboard.resumeSessionId}`}
              className={`${primaryButtonClass} inline-flex w-fit items-center gap-2`}
            >
              Continue quiz
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className={`${cardClass} flex items-center gap-4`}>
            <Mascot pose="thinking" size="md" bob />
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Nothing in progress. A round is ten questions and takes a few minutes.
              </p>
              {dashboard.bestCategorySlug && (
                <Link href={`/arena/${dashboard.bestCategorySlug}`} className={primaryButtonClass}>
                  Start a round
                </Link>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Each headline number keeps its size; the drawing around it says which way it is
          going, which is the part that brings somebody back tomorrow. */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StreakGraph series={series} streak={dashboard.dayStreak} />
        <AccuracyGraph correct={dashboard.correct} solved={dashboard.solved} />
        <AnsweredGraph
          solved={dashboard.solved}
          bankSize={
            domainPage.domains.find((d) => d.id === dashboard.bestCategoryId)?.questionCount ?? 0
          }
        />
        <RankGraph
          rank={dashboard.rank}
          ratedPlayers={dashboard.ratedPlayers}
          solved={dashboard.solved}
        />
      </section>

      <section className={`${cardClass} flex flex-wrap items-center gap-4`}>
        <div className="flex min-w-48 flex-1 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Today&rsquo;s goal</h2>
            <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
              <strong className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {goalDone}
              </strong>
              /{dashboard.dailyGoal}
            </span>
          </div>
          <span className="h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
            <span
              className="block h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${Math.max(goalPercent, 2)}%` }}
            />
          </span>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {goalLeft === 0
              ? 'Done for today — anything more is a bonus.'
              : `${goalLeft} question${goalLeft === 1 ? '' : 's'} to go.`}
          </p>
        </div>

        <Mascot pose={goalLeft === 0 ? 'correct' : 'hint'} size="md" bob={goalLeft > 0} />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Your quizzes</h2>
          <Link
            href="/arena/explore"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            View all
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {domainPage.domains.map((domain) => {
            const standing = standings.get(domain.id)
            const seen = standing
              ? Math.min(100, Math.round((standing.solved / domain.questionCount) * 100))
              : 0

            return (
              <li key={domain.id}>
                <Link
                  href={`/arena/${domain.slug}`}
                  className={`${cardClass} group flex h-full flex-col gap-3 transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-lg`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-balance text-zinc-950 dark:text-zinc-50">
                      {domain.name}
                    </h3>
                    <Mascot
                      pose={standing ? 'trophy' : 'thinking'}
                      size="sm"
                      className="transition-transform duration-300 group-hover:-translate-y-1"
                    />
                  </div>

                  {standing ? (
                    <div className="flex flex-col gap-1.5">
                      <span className="h-1.5 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{ width: `${Math.max(seen, 3)}%` }}
                        />
                      </span>
                      <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {standing.solved}/{domain.questionCount} answered ·{' '}
                        {accuracy(standing.correct, standing.solved)}% right
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {domain.questionCount} question{domain.questionCount === 1 ? '' : 's'} · not started
                    </p>
                  )}

                  <span className={`${primaryButtonClass} mt-auto w-fit`}>
                    {standing ? 'Continue' : 'Start'}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {dashboard.bestCategoryId && (
        <Suspense fallback={null}>
          <Neighbourhood
            categoryId={dashboard.bestCategoryId}
            categoryName={dashboard.bestCategoryName}
            categorySlug={dashboard.bestCategorySlug}
            solved={dashboard.solved}
          />
        </Suspense>
      )}
    </>
  )
}

/**
 * Why any of this exists, at the top of the page.
 *
 * The Arena's one real idea is that a rating measures what you can do rather than how much
 * time you have put in, and nobody arrives knowing that. Three short claims, each of which is
 * literally true of the engine underneath — no adjectives doing work the product does not.
 */
function WhyArena() {
  const claims = [
    ['Questions find your level', 'Never trivial, never hopeless — the bank is matched to your rating.'],
    ['Grinding does not work', 'An easy question you were expected to get right moves you by 3, not 30.'],
    ['Difficulty is measured', 'Every question is rated by how people actually answer it, not by a guess.'],
  ]

  return (
    /* One committed look in both themes rather than a light and a dark variant: the panel
       carries its own surface, so nothing underneath it changes what the text sits on. Every
       layer below is a gradient — no image request, no JavaScript, and nothing that animates,
       which is what keeps it cheap on the budget Android this is mostly read on. */
    <section className="relative isolate overflow-hidden rounded-2xl bg-[#8d0f24] p-5 sm:p-6">
      {/* Base wash: deep crimson at the corners, brighter through the middle, so the panel
          reads as lit rather than flat-filled. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-30 bg-[linear-gradient(115deg,#6d0a1b_0%,#c81432_46%,#9b1136_78%,#5f0817_100%)]"
      />

      {/* Two blurred blobs. The warm one lifts the corner the mascot stands in; the cool one
          keeps the far end from going muddy where the third claim sits. */}
      <div
        aria-hidden="true"
        className="absolute -top-24 -left-16 -z-20 size-72 rounded-full bg-[#ff6b57] opacity-40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-20 -bottom-28 -z-20 size-80 rounded-full bg-[#4b0f5e] opacity-45 blur-3xl"
      />

      {/* Pattern, at the strength where you notice the texture and never the lines: a dot grid
          over diagonal hairlines, masked so it fades out before it reaches the text. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-[0.09] [background-image:radial-gradient(rgba(255,255,255,0.85)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(to_bottom_right,black,transparent_70%)]"
      />
      {/* Barely there on purpose — at full strength the diagonals competed with the text for
          attention, which is the opposite of what a texture is for. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-[0.04] [background-image:repeating-linear-gradient(125deg,transparent_0_15px,rgba(255,255,255,0.7)_15px_16px)]"
      />

      {/* A single hairline of light along the top edge — the thing that stops a coloured block
          looking like a coloured block. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* The mascot ships on a white plate, which on this red is exactly the sticker it was
            drawn to be; the ring gives it an edge instead of a seam. */}
        <div className="shrink-0 rounded-full ring-1 ring-white/30">
          <Mascot pose="hero" size="md" bob />
        </div>

        <div className="flex flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Why the Arena</h2>
            <Link
              href="/arena/assistant"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#8d0f24] shadow-sm transition-colors hover:bg-white"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              Ask the assistant
            </Link>
          </div>

          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            {claims.map(([title, detail]) => (
              <div key={title} className="flex flex-col gap-0.5">
                <dt className="text-sm font-semibold text-white">{title}</dt>
                {/* white/85 rather than a dimmer tint: below that it drops under 4.5:1 against
                    the lightest part of the gradient. */}
                <dd className="text-xs leading-relaxed text-white/85">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

/**
 * The board around you.
 *
 * Ranks 16-20 rather than 1-5, because a top-five list tells somebody in 200th place nothing
 * they can act on. Two above and two below is a position with somebody to catch.
 */
async function Neighbourhood({
  categoryId,
  categoryName,
  categorySlug,
  solved,
}: {
  categoryId: string
  categoryName: string | null
  categorySlug: string | null
  solved: number
}) {
  const rows = await getNeighbourhood(categoryId, 2)
  const toPlace = Math.max(0, 20 - solved)

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
          <Trophy className="size-4 text-amber-500" aria-hidden="true" />
          Leaderboard{categoryName ? ` — ${categoryName}` : ''}
        </h2>
        {categorySlug && (
          <Link
            href={`/arena/${categorySlug}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            Full board
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex items-center gap-4">
          <Mascot pose="champion" size="md" bob />
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Nobody has placed yet — {toPlace} more answer{toPlace === 1 ? '' : 's'} and the top
            spot is yours.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col gap-1">
          {rows.map((row) => (
            <li
              key={row.userId}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 ${
                row.isYou ? 'bg-accent/5 ring-1 ring-accent/30' : ''
              }`}
            >
              <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-zinc-400">
                #{row.rank}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-950 dark:text-zinc-50">
                {row.displayName ?? 'Anonymous'}
                {row.isYou && (
                  <span className="ml-2 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">
                    YOU
                  </span>
                )}
              </span>
              <span className="hidden shrink-0 text-xs tabular-nums text-zinc-400 sm:inline">
                {row.correct} correct
              </span>
              <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {displayRating(row.rating)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${cardClass} h-32 animate-pulse`} />
        <div className={`${cardClass} h-32 animate-pulse`} />
      </div>
      <div className={`${cardClass} h-20 animate-pulse`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className={`${cardClass} h-36 animate-pulse`} />
        <div className={`${cardClass} h-36 animate-pulse`} />
        <div className={`${cardClass} h-36 animate-pulse`} />
      </div>
    </div>
  )
}
