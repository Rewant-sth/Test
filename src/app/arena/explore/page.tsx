import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Pagination } from '@/components/pagination'
import { Mascot } from '@/components/quiz/mascot'
import { getMyStandings, getQuizDomainPage } from '@/lib/queries/quiz'
import { accuracy, displayRating } from '@/lib/quiz'
import { cardClass, primaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Explore — Quiz Arena',
  description: 'Every question bank in the Arena.',
}

type Params = { page?: string }

export default function ExplorePage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Explore</h1>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">Every bank, and where you stand in it.</p>
      </div>
      <Suspense fallback={<div className={`${cardClass} h-40 animate-pulse`} />}>
        <Banks searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Banks({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const [page, standings] = await Promise.all([
    getQuizDomainPage(Number(params.page ?? '1')),
    getMyStandings(),
  ])

  if (page.total === 0) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 py-10 text-center`}>
        <Mascot pose="searching" size="lg" bob />
        <p className="text-zinc-500 dark:text-zinc-400">No banks published yet.</p>
      </div>
    )
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {page.domains.map((domain) => {
          const standing = standings.get(domain.id)
          return (
            <li key={domain.id}>
              <Link
                href={`/arena/${domain.slug}`}
                className={`${cardClass} group flex h-full flex-col gap-3 transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-lg`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">{domain.name}</h2>
                  <Mascot pose={standing ? 'trophy' : 'thinking'} size="sm" />
                </div>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {domain.questionCount} question{domain.questionCount === 1 ? '' : 's'}
                  {standing && ` · ${displayRating(standing.rating)} · ${accuracy(standing.correct, standing.solved)}% right`}
                </p>
                <span className={`${primaryButtonClass} mt-auto w-fit`}>
                  {standing ? 'Continue' : 'Start'}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <Pagination currentPage={page.page} totalPages={page.totalPages} basePath="/arena/explore" />
    </>
  )
}
