import Link from 'next/link'
import { Check, Search, X } from 'lucide-react'

import { VACANCY_KEYWORD_GROUPS, serialiseKeywords } from '@/lib/vacancy-keywords'
import { inputClass } from '@/lib/ui'

/**
 * Keyword search and the multi-select keyword chips.
 *
 * A server component with plain links and a GET form rather than a client component with
 * state: the result is a URL, which means a filtered view can be linked, bookmarked and
 * shared, and the back button behaves. It also works with JavaScript off, which is worth
 * something for a page whose audience is often on a borrowed or throttled connection.
 *
 * Multi-select without JavaScript works because every chip is a link to the *result* of
 * toggling itself — the current selection plus or minus that one term. No checkbox state to
 * keep, and each chip's href is a complete, shareable description of where it goes.
 *
 * Neither the form nor the chip links carry `page`. Changing a filter should land on page 1
 * of the new result, and dropping the parameter is what does that.
 */
export function VacancyFilters({
  query,
  selected,
}: {
  query: string
  selected: string[]
}) {
  const hasFilters = selected.length > 0 || query.length > 0

  /** The URL for the list with `terms` selected, keeping the typed query. */
  const hrefFor = (terms: string[]) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    const k = serialiseKeywords(terms)
    if (k) params.set('k', k)
    const qs = params.toString()
    return qs ? `/vacancies?${qs}` : '/vacancies'
  }

  return (
    <div className="flex flex-col gap-4">
      <form action="/vacancies" method="get" className="flex gap-2">
        {/* Keeps the chip selection when the box is submitted — without this, typing a word
            would silently throw away every chip the visitor had picked. */}
        {selected.length > 0 && (
          <input type="hidden" name="k" value={serialiseKeywords(selected)} />
        )}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search notices — post, service, or keyword"
            aria-label="Search vacancy notices"
            className={`${inputClass} pl-9`}
          />
        </div>
        <button
          type="submit"
          className="rounded-md border border-black/8 px-4 text-sm font-medium transition-colors hover:bg-black/4 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]"
        >
          Search
        </button>
      </form>

      <div className="flex flex-col gap-2.5">
        {VACANCY_KEYWORD_GROUPS.map((group) => (
          <div key={group.heading} className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 w-20 shrink-0 text-xs font-medium tracking-wide text-zinc-400 uppercase">
              {group.heading}
            </span>
            {group.keywords.map((keyword) => {
              const active = selected.includes(keyword.term)
              const next = active
                ? selected.filter((t) => t !== keyword.term)
                : [...selected, keyword.term]

              return (
                <Link
                  key={keyword.term}
                  href={hrefFor(next)}
                  // A link that toggles is a switch, and that is what it should announce.
                  role="switch"
                  aria-checked={active}
                  className={
                    active
                      ? 'inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground'
                      : 'inline-flex items-center rounded-full border border-black/8 px-3 py-1 text-sm text-zinc-600 transition-colors hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]'
                  }
                >
                  {active && <Check className="size-3.5" aria-hidden="true" />}
                  {keyword.label}
                </Link>
              )
            })}
          </div>
        ))}
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <span>
            {/* Spelling out the logic, because "two filters" can plausibly mean either, and a
                visitor should not have to infer it from the result count. */}
            Showing notices that match{' '}
            {selected.length > 1 ? 'every category you picked' : 'your filter'}.
          </span>
          <Link
            href="/vacancies"
            className="inline-flex items-center gap-1 rounded-full border border-black/8 px-2.5 py-0.5 font-medium transition-colors hover:bg-black/4 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]"
          >
            <X className="size-3.5" aria-hidden="true" />
            Clear all
          </Link>
        </div>
      )}
    </div>
  )
}
