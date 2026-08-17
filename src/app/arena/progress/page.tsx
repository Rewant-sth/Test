import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { AccuracyDonut, AccuracyOverTime, RatingTrend } from '@/components/quiz/charts'
import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { getDashboard, getTimeseries } from '@/lib/queries/arena'
import { displayRating, tierFor } from '@/lib/quiz'
import { cardClass, primaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = { title: 'Progress — Quiz Arena', robots: { index: false } }

export default function ProgressPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Progress</h1>
      <Suspense fallback={<div className={`${cardClass} h-64 animate-pulse`} />}>
        <Body />
      </Suspense>
    </div>
  )
}

async function Body() {
  const profile = await getCurrentProfile()
  if (!profile) return <SignIn />

  const [dashboard, series] = await Promise.all([getDashboard(), getTimeseries(14)])
  if (!dashboard) return null

  const tier = tierFor(dashboard.rating)

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${cardClass} flex flex-col gap-3 lg:col-span-2`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Accuracy over time</h2>
            <span className="text-xs text-zinc-400">last 14 days</span>
          </div>
          <AccuracyOverTime points={series} />
        </section>

        <section className={`${cardClass} flex flex-col gap-3`}>
          <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Question accuracy</h2>
          <AccuracyDonut
            correct={dashboard.correct}
            incorrect={Math.max(0, dashboard.solved - dashboard.correct)}
          />
        </section>
      </div>

      <section className={`${cardClass} flex flex-col gap-3`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Rating trend</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tier.className}`}>
            {tier.name} · {displayRating(dashboard.rating)}
          </span>
        </div>
        <RatingTrend points={series} />
      </section>
    </>
  )
}

function SignIn() {
  return (
    <div className={`${cardClass} flex flex-col items-center gap-4 py-10 text-center`}>
      <Mascot pose="searching" size="lg" bob />
      <p className="text-zinc-500 dark:text-zinc-400">Sign in to see your progress.</p>
      <Link href="/login?next=/arena/progress" className={primaryButtonClass}>Sign in</Link>
    </div>
  )
}
