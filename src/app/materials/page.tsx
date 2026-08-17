import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Heart, TriangleAlert } from 'lucide-react'

import { MaterialsFilters, type SortKey } from '@/components/materials-filters'
import {
  getCurrentYear,
  getMaterialsList,
  getTaxonomy,
  searchMaterials,
} from '@/lib/queries/materials'
import { cardClass } from '@/lib/ui'
import type { Enums } from '@/lib/supabase/database.types'

const TYPE_LABEL: Record<string, string> = {
  pdf: 'PDF',
  notes: 'Notes',
  link: 'Link',
  video_link: 'Video',
}

const MATERIAL_TYPES: Enums<'material_type'>[] = ['pdf', 'notes', 'link', 'video_link']

const SORT_COLUMNS: Record<SortKey, { column: string; ascending: boolean }> = {
  newest: { column: 'created_at', ascending: false },
  likes: { column: 'like_count', ascending: false },
  comments: { column: 'comment_count', ascending: false },
  title: { column: 'title', ascending: true },
}

/**
 * PostgREST's `or=` filter is a comma/parenthesis-delimited grammar, so those characters
 * in raw user input would change the meaning of the filter rather than be searched for.
 * `%` and `_` are LIKE wildcards and would otherwise let a query match everything.
 */
function escapeSearchTerm(term: string): string {
  return term.replace(/[,()%_\\*]/g, ' ').trim()
}

type Params = { q?: string; category?: string; subject?: string; type?: string; sort?: string }

// The heading prerenders; the filters and results depend on the query string, so they
// render per request over cached rows.
export default function MaterialsPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Study materials</h1>
      <Suspense fallback={<MaterialsSkeleton />}>
        <MaterialsResults searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function MaterialsResults({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams

  const q = params.q?.trim() ?? ''
  const category = params.category ?? ''
  const subject = params.subject ?? ''
  const type = MATERIAL_TYPES.includes(params.type as Enums<'material_type'>) ? params.type! : ''
  const sort: SortKey = params.sort && params.sort in SORT_COLUMNS ? (params.sort as SortKey) : 'newest'

  const filters = { category, subject, type, sort: SORT_COLUMNS[sort] }
  const safeTerm = escapeSearchTerm(q)

  const [{ categories, subjects }, materials, currentYear] = await Promise.all([
    getTaxonomy(),
    safeTerm ? searchMaterials(safeTerm, filters) : getMaterialsList(filters),
    getCurrentYear(),
  ])

  return (
    <>
      <MaterialsFilters
        categories={categories}
        subjects={subjects}
        current={{ q, category, subject, type, sort }}
        resultCount={materials.length}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {materials.map((m) => {
          const isStale = m.year_applicable !== null && m.year_applicable < currentYear
          return (
            <Link key={m.id} href={`/materials/${m.id}`} className={`${cardClass} flex flex-col gap-2 p-0 transition-colors hover:border-black/20 dark:hover:border-white/30`}>
              {m.thumbnail_url ? (
                <Image
                  src={m.thumbnail_url}
                  alt=""
                  width={512}
                  height={288}
                  sizes="(min-width: 1024px) 20rem, (min-width: 640px) 50vw, 100vw"
                  className="aspect-video w-full rounded-t-xl object-cover"
                />
              ) : (
                <div className="aspect-video w-full rounded-t-xl bg-zinc-100 dark:bg-zinc-800" />
              )}
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {TYPE_LABEL[m.material_type]}
                  </span>
                  {m.is_paid && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Paid
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-medium break-words text-zinc-950 dark:text-zinc-50">{m.title}</h2>
                {m.description && (
                  <p className="line-clamp-2 text-base break-words text-zinc-500 dark:text-zinc-400">{m.description}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 text-sm text-zinc-400">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" />
                      {m.like_count}
                    </span>
                    <span>·</span>
                    <span>{m.comment_count} comments</span>
                  </span>
                  {m.year_applicable && (
                    <span className={isStale ? 'flex items-center gap-1 text-amber-600 dark:text-amber-400' : ''}>
                      {isStale && <TriangleAlert className="h-3.5 w-3.5" />}
                      {isStale ? `${m.year_applicable} (may be outdated)` : m.year_applicable}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
        {materials.length === 0 && (
          <div className="col-span-full flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-base text-zinc-500 dark:text-zinc-400">
              {q ? `No materials match “${q}”.` : 'No materials match these filters.'}
            </p>
            <Link href="/materials" className="text-base text-zinc-500 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50">
              Clear filters
            </Link>
          </div>
        )}
      </div>
    </>
  )
}

function MaterialsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-24 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-64 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
        ))}
      </div>
    </div>
  )
}
