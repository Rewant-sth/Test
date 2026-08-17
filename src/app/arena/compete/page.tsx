import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Radio, Trophy } from 'lucide-react'

import { Mascot } from '@/components/quiz/mascot'
import { getLeaderboard, getQuizDomains } from '@/lib/queries/quiz'
import { displayRating } from '@/lib/quiz'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Compete — Quiz Arena',
  description: 'Live rooms and the leaderboards for every bank.',
}

export default function CompetePage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Compete</h1>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">
          Play against the clock with everyone else, or climb a board at your own pace.
        </p>
      </div>

      <Link href="/arena/live" className={`${cardClass} flex items-center gap-4 transition-colors hover:border-accent/40`}>
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/10">
          <Radio className="size-5 text-accent" aria-hidden="true" />
          <span className="absolute inset-0 animate-ping rounded-full bg-accent/20 motion-reduce:animate-none" />
        </span>
        <span className="flex-1">
          <strong className="block font-semibold text-zinc-950 dark:text-zinc-50">Live quiz</strong>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            Same question, same moment — here speed counts.
          </span>
        </span>
        <span className={secondaryButtonClass}>Join</span>
      </Link>

      <Suspense fallback={<div className={`${cardClass} h-40 animate-pulse`} />}>
        <Boards />
      </Suspense>
    </div>
  )
}

async function Boards() {
  const domains = await getQuizDomains()
  const boards = await Promise.all(
    domains.map(async (domain) => ({ domain, rows: await getLeaderboard(domain.id, 3) }))
  )

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
        <Trophy className="size-4 text-amber-500" aria-hidden="true" />
        Leaderboards
      </h2>

      <ul className="grid gap-4 sm:grid-cols-2">
        {boards.map(({ domain, rows }) => (
          <li key={domain.id} className={`${cardClass} flex flex-col gap-3`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-medium text-zinc-950 dark:text-zinc-50">{domain.name}</h3>
              <Link href={`/arena/${domain.slug}`} className="text-sm font-medium text-accent hover:underline">
                Full board
              </Link>
            </div>

            {rows.length === 0 ? (
              <div className="flex items-center gap-3">
                <Mascot pose="champion" size="sm" />
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Unclaimed — 20 answers takes the top spot.
                </p>
              </div>
            ) : (
              <ol className="flex flex-col gap-1">
                {rows.map((row, index) => (
                  <li key={row.userId} className="flex items-center gap-2 text-sm">
                    <span className="w-5 shrink-0 font-semibold tabular-nums text-zinc-400">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-zinc-950 dark:text-zinc-50">
                      {row.displayName ?? 'Anonymous'}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {displayRating(row.rating)}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <Link href={`/arena/${domain.slug}`} className={`${primaryButtonClass} mt-auto w-fit`}>
              Play
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
