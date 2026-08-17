import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { RoadmapPath } from '@/components/roadmap/roadmap-path'
import { RoadmapProgressBar } from '@/components/roadmap/progress-bar'
import { getCurrentProfile } from '@/lib/auth'
import { getPublicRoadmap, getPublicRoadmapSlugs } from '@/lib/queries/roadmaps'
import { loadRoadmapView } from '@/lib/roadmap-view'
import { PROGRESS_ORDER, PROGRESS_STATES, settledCount } from '@/lib/roadmaps'
import { NO_SUCH_SLUG, orPlaceholder } from '@/lib/static-params'
import { createClient } from '@/lib/supabase/server'

export async function generateStaticParams() {
  const slugs = await getPublicRoadmapSlugs()
  // Cache Components refuses an empty list, and there are legitimately no roadmaps yet —
  // the same placeholder the blog and events routes use.
  return orPlaceholder(
    slugs.map((slug) => ({ slug })),
    { slug: NO_SUCH_SLUG }
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const roadmap = await getPublicRoadmap(slug)

  if (!roadmap) return { title: 'Roadmap not found' }

  const description = roadmap.summary ?? `A step-by-step preparation path: ${roadmap.title}.`

  return {
    title: roadmap.title,
    description,
    openGraph: { type: 'article', title: roadmap.title, description, url: `/roadmaps/${slug}` },
  }
}

/**
 * The body is deferred rather than prerendered, the same way the event detail page is: the
 * path itself is cacheable, but everything laid over it — which nodes this reader has
 * finished, whether they can track at all — turns on who is asking.
 *
 * This file renders; `loadRoadmapView()` decides what to render. Choosing a client, working
 * out entitlement and totting up progress were all happening inline here, which left one
 * component equally responsible for the data and the layout.
 */
export default function RoadmapPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<RoadmapSkeleton />}>
        <RoadmapDetail params={params} />
      </Suspense>
    </div>
  )
}

async function RoadmapDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const profile = await getCurrentProfile()
  const supabase = await createClient()
  const view = await loadRoadmapView(supabase, slug, profile)

  if (!view) {
    notFound()
  }

  const { roadmap, stages, progress, completion, premium, adminPreview } = view

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link
          href="/roadmaps"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← All roadmaps
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            {roadmap.title}
          </h1>
          {roadmap.status === 'draft' && (
            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              Draft — only you can see this
            </span>
          )}
        </div>
        {roadmap.summary && (
          <p className="text-lg text-zinc-500 dark:text-zinc-400">{roadmap.summary}</p>
        )}
        {roadmap.description && (
          <p className="max-w-prose whitespace-pre-wrap text-zinc-600 dark:text-zinc-300">
            {roadmap.description}
          </p>
        )}
      </header>

      {adminPreview && (
        <p className="rounded-xl border border-dashed border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Paid from stage {roadmap.paid_from_position! + 1}. You are seeing it unlocked because
          you are an admin — visitors see the unlock notice and price here. Open it in a
          private window to check what they get.
        </p>
      )}

      {profile && roadmap.node_count > 0 && (
        <div className="rounded-xl border border-black/8 p-4 dark:border-white/14.5">
          <RoadmapProgressBar
            percent={completion.percent}
            settled={settledCount(completion)}
            total={completion.total}
            size="md"
          />
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {/* Built from the shared descriptors, so a new state appears here by itself. */}
            {PROGRESS_ORDER.map(
              (state) =>
                `${completion.counts[state]} ${PROGRESS_STATES[state].label.toLowerCase()}`
            ).join(' · ')}
          </p>
        </div>
      )}

      {!profile && (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-3 text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          <Link href="/login" className="underline hover:no-underline">
            Sign in
          </Link>{' '}
          to keep track of what you have finished on this roadmap.
        </p>
      )}

      <RoadmapPath
        stages={stages}
        progress={progress}
        canTrack={Boolean(profile)}
        premium={premium ? { ...premium, roadmapTitle: roadmap.title } : undefined}
      />
    </>
  )
}

function RoadmapSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden="true">
      <div className="h-9 w-2/3 rounded bg-black/[.06] dark:bg-white/[.08]" />
      <div className="h-5 w-1/2 rounded bg-black/[.06] dark:bg-white/[.08]" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-32 rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
      ))}
    </div>
  )
}
