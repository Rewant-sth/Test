import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, FileText } from 'lucide-react'

import { HighlightText, postTermsIn } from '@/components/highlight-text'
import { Pagination } from '@/components/pagination'
import { VacancyFilters } from '@/components/vacancy-filters'
import { VacancySubscribe } from '@/components/vacancy-subscribe'
import { displayNoticeDate } from '@/lib/nepali-date'
import { getVacancyNoticePage, type VacancyNotice } from '@/lib/queries/vacancies'
import { parseSelectedKeywords, serialiseKeywords } from '@/lib/vacancy-keywords'
import { cardClass } from '@/lib/ui'

const DESCRIPTION =
  'Advertisement notices published by the Public Service Commission (लोक सेवा आयोग), mirrored here with their Bikram Sambat dates and an English translation. Get an email the moment a new one is out.'

export const metadata: Metadata = {
  title: 'Vacancy notices',
  description: DESCRIPTION,
  openGraph: {
    title: 'Vacancy notices',
    description: DESCRIPTION,
    url: '/vacancies',
  },
}

type Params = { page?: string; q?: string; k?: string }

// The heading and the sign-up box are static. The listing depends on ?page, so it is the
// only part that reads the request — awaiting searchParams out here would hold the whole
// route back from prerendering, which Cache Components rejects at build time.
export default function VacanciesPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Vacancy notices</h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400">
          Advertisement notices from the Public Service Commission, as they are published.
        </p>
      </div>

      <VacancySubscribe />

      <Suspense fallback={<NoticesSkeleton />}>
        <NoticeList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function NoticeList({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  // Number('') is 0 and Number('abc') is NaN; the query clamps both back to page 1.
  const requested = Number(params.page ?? '1')
  const query = (params.q ?? '').trim()
  // Anything not in the curated list is dropped here, which is what makes these terms safe to
  // put straight into the filter.
  const selected = parseSelectedKeywords(params.k)
  const { notices, total, totalPages, page, pastEnd } = await getVacancyNoticePage(
    requested,
    query,
    selected
  )

  return (
    <>
      <VacancyFilters query={query} selected={selected} />
      <NoticeResults
        notices={notices}
        total={total}
        totalPages={totalPages}
        page={page}
        query={query}
        selected={selected}
        pastEnd={pastEnd}
      />
    </>
  )
}

function NoticeResults({
  notices,
  total,
  totalPages,
  page,
  query,
  selected,
  pastEnd,
}: {
  notices: VacancyNotice[]
  total: number
  totalPages: number
  page: number
  query: string
  selected: string[]
  pastEnd: boolean
}) {
  // The typed query and every selected chip, so a hit is marked whichever produced it.
  const searchTerms = [...selected, ...(query ? [query] : [])]

  if (pastEnd) {
    return (
      <div className={`${cardClass} text-center`}>
        <p className="text-zinc-500 dark:text-zinc-400">
          Nothing on this page. Try{' '}
          <Link href="/vacancies" className="text-accent hover:underline">
            the first page
          </Link>
          .
        </p>
      </div>
    )
  }

  if (total === 0) {
    return (
      <div className={`${cardClass} text-center`}>
        <p className="text-zinc-500 dark:text-zinc-400">
          {query || selected.length > 0 ? (
            <>
              Nothing matches these filters. Try fewer, or{' '}
              <Link href="/vacancies" className="text-accent hover:underline">
                browse everything
              </Link>
              .
            </>
          ) : (
            'No notices yet. They will appear here as soon as the commission publishes one.'
          )}
        </p>
      </div>
    )
  }

  if (notices.length === 0) {
    // A page number past the end — a stale link, or someone editing the query string.
    return (
      <div className={`${cardClass} text-center`}>
        <p className="text-zinc-500 dark:text-zinc-400">
          Nothing on this page. Try{' '}
          <Link href="/vacancies" className="text-accent hover:underline">
            the first page
          </Link>
          .
        </p>
      </div>
    )
  }

  return (
    <>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        {total} notice{total === 1 ? '' : 's'}
        {(query || selected.length > 0) && <> matching your filters</>}
      </p>

      <ul className="flex flex-col gap-3">
        {notices.map((notice) => {
          const date = displayNoticeDate(notice.upload_date_bs, notice.upload_date)
          const marks =
            searchTerms.length > 0 ? searchTerms : postTermsIn(notice.title_en)

          return (
            <li key={notice.id} className={`${cardClass} flex flex-col gap-2`}>
              {date && (
                <p className="text-sm font-medium text-accent">
                  {/* datetime carries the Gregorian date: it is the machine-readable one,
                      and the Bikram Sambat string is what the reader sees. */}
                  <time dateTime={notice.upload_date ?? undefined}>{date}</time>
                </p>
              )}

              {/* The Nepali title stays primary. It is what the commission published and
                  what a reader matches against psc.gov.np; the English is a reading aid,
                  and `lang` lets a screen reader switch voice for each. */}
              {/* What was searched for is marked in both titles. With nothing searched, the
                  post is marked instead, so the list still has something to scan for rather
                  than four lines of undifferentiated prose. */}
              <p lang="ne" className="text-base leading-relaxed text-zinc-950 dark:text-zinc-50">
                <HighlightText text={notice.title} terms={marks} />
              </p>
              {notice.title_en && (
                <p lang="en" className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  <HighlightText text={notice.title_en} terms={marks} />
                </p>
              )}

              {notice.file_url && (
                <a
                  href={notice.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                >
                  <FileText className="size-4" aria-hidden="true" />
                  Open the notice
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </li>
          )
        })}
      </ul>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        basePath="/vacancies"
        searchParams={{ q: query || undefined, k: serialiseKeywords(selected) }}
      />

      {/* Attribution, and the way out for anyone who wants the authoritative copy. Every
          file above is served from psc.gov.np, so nothing here is being passed off as ours. */}
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Published by the{' '}
        <a
          href="https://psc.gov.np/category/notice-advertisement"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          Public Service Commission
        </a>
        . English titles are machine translations, provided as a reading aid — always check
        the commission&rsquo;s own notice before acting on a deadline.
      </p>
    </>
  )
}

function NoticesSkeleton() {
  return (
    <ul className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, index) => (
        <li key={index} className={`${cardClass} flex flex-col gap-2`}>
          <div className="h-4 w-28 animate-pulse rounded bg-black/8 dark:bg-white/10" />
          <div className="h-4 w-full animate-pulse rounded bg-black/8 dark:bg-white/10" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-black/8 dark:bg-white/10" />
        </li>
      ))}
    </ul>
  )
}
