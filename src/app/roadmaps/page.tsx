import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ListChecks, Route } from 'lucide-react'

import { RoadmapProgressBar } from '@/components/roadmap/progress-bar'
import { getCurrentProfile } from '@/lib/auth'
import { getPublicRoadmaps } from '@/lib/queries/roadmaps'
import { createClient } from '@/lib/supabase/server'
import { cardClass } from '@/lib/ui'

const TITLE = 'Study roadmaps'
const DESCRIPTION =
  'Step-by-step preparation paths for Lok Sewa Aayog exams — what to study, in what order, with the material for each stage.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: '/roadmaps' },
}

/**
 * The heading is static; the listing below depends on who is asking, because a signed-in
 * visitor sees their own progress on each card. The cards themselves come from cached rows.
 */
export default function RoadmapsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">{TITLE}</h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400">
          What to study, in what order. Follow a path and keep track of what you have finished.
        </p>
      </div>

      <Suspense fallback={<RoadmapsSkeleton />}>
        <RoadmapListing />
      </Suspense>
    </div>
  )
}

async function RoadmapListing() {
  const roadmaps = await getPublicRoadmaps()

  if (roadmaps.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-black/10 px-4 py-16 text-center text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
        No roadmaps published yet. Check back soon.
      </p>
    )
  }

  // Counted in Postgres, one indexed read. This used to pull every progress row the reader
  // owned, join each back to its node to find out which roadmap it belonged to, and total
  // them in JavaScript — work that grew with how much they had studied.
  const profile = await getCurrentProfile()
  const settledByRoadmap = new Map<string, number>()

  if (profile) {
    const supabase = await createClient()
    const { data } = await supabase.rpc('my_roadmap_progress')

    for (const row of data ?? []) {
      settledByRoadmap.set(row.roadmap_id, row.settled)
    }
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {roadmaps.map((roadmap) => {
        const settled = settledByRoadmap.get(roadmap.id) ?? 0
        const percent =
          roadmap.node_count === 0 ? 0 : Math.round((settled / roadmap.node_count) * 100)

        return (
          <li key={roadmap.id}>
            <Link
              href={`/roadmaps/${roadmap.slug}`}
              className={`${cardClass} flex h-full flex-col gap-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/[.05] dark:hover:shadow-black/25`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <Route className="h-4 w-4" aria-hidden="true" />
                </span>
                {roadmap.exam_category && (
                  <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-white/[.08] dark:text-zinc-300">
                    {roadmap.exam_category.name}
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{roadmap.title}</h2>
                {roadmap.summary && (
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{roadmap.summary}</p>
                )}
              </div>

              <div className="mt-auto flex flex-col gap-2 pt-2">
                <span className="flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  {roadmap.node_count} {roadmap.node_count === 1 ? 'topic' : 'topics'}
                </span>
                {profile && roadmap.node_count > 0 && (
                  <RoadmapProgressBar percent={percent} settled={settled} total={roadmap.node_count} />
                )}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function RoadmapsSkeleton() {
  return (
    <div className="grid animate-pulse gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
      ))}
    </div>
  )
}
