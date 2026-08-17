import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Mascot } from '@/components/quiz/mascot'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { getCurrentProfile } from '@/lib/auth'
import { getDashboard } from '@/lib/queries/arena'
import { getMyStandings, getQuizDomains } from '@/lib/queries/quiz'
import { accuracy, displayRating, meanSeconds, tierFor } from '@/lib/quiz'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = { title: 'Profile — Quiz Arena', robots: { index: false } }

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Profile</h1>
      <Suspense fallback={<div className={`${cardClass} h-64 animate-pulse`} />}>
        <Body />
      </Suspense>
    </div>
  )
}

async function Body() {
  const profile = await getCurrentProfile()
  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">Sign in to see your profile.</p>
        <Link href="/login?next=/arena/profile" className={primaryButtonClass}>Sign in</Link>
      </div>
    )
  }

  const supabase = await createClient()
  const [dashboard, standings, domains, { data: unlocks }] = await Promise.all([
    getDashboard(),
    getMyStandings(),
    getQuizDomains(),
    supabase.from('achievement_unlocks').select('code').eq('user_id', profile.id),
  ])

  if (!dashboard) return null
  const tier = tierFor(dashboard.rating)
  const earned = unlocks?.length ?? 0

  return (
    <>
      <section className={`${cardClass} flex items-center gap-4`}>
        <Mascot pose={dashboard.dayStreak >= 3 ? 'streak' : 'hero'} size="lg" bob />
        <div className="flex flex-col gap-1">
          <span className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            {profile.displayName ?? 'Anonymous'}
          </span>
          <span className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tier.className}`}>
              {tier.name}
            </span>
            <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
              {displayRating(dashboard.rating)}
            </span>
          </span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
            {dashboard.solved} answered · {accuracy(dashboard.correct, dashboard.solved)}% right ·{' '}
            {earned}/{ACHIEVEMENTS.length} achievements
            {dashboard.premium && <span className="ml-2 font-medium text-amber-600">Premium</span>}
          </span>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Standing by bank</h2>
        {standings.size === 0 ? (
          <div className={`${cardClass} text-center`}>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No bank played yet.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {domains
              .filter((domain) => standings.has(domain.id))
              .map((domain) => {
                const standing = standings.get(domain.id)!
                return (
                  <li key={domain.id} className={`${cardClass} flex items-center gap-3 p-3`}>
                    <span className="min-w-0 flex-1 truncate text-sm text-zinc-950 dark:text-zinc-50">
                      {domain.name}
                    </span>
                    <span className="hidden text-xs text-zinc-400 tabular-nums sm:inline">
                      {standing.solved} answered · {meanSeconds(standing.totalMs, standing.solved) ?? '—'}s
                    </span>
                    <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {displayRating(standing.rating)}
                    </span>
                  </li>
                )
              })}
          </ul>
        )}
      </section>
    </>
  )
}
