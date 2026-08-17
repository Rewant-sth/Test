import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Eye, EyeOff, Search, Star } from 'lucide-react'

import { FeedbackList } from '@/components/events/feedback-list'
import { ParticipantList } from '@/components/events/participant-list'
import { ParticipantStats } from '@/components/events/participant-stats'
import { StarRating } from '@/components/events/star-rating'
import { Pagination } from '@/components/pagination'
import { requireParticipantAccessPage } from '@/lib/auth'
import { formatEventWhen, getAverageRating } from '@/lib/events'
import { loadEventDesk } from '@/lib/participants'
import { createClient } from '@/lib/supabase/server'
import { inputClass } from '@/lib/ui'

export default async function ParticipantsEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ q?: string; starred?: string; private?: string; page?: string }>
}) {
  const profile = await requireParticipantAccessPage()

  const [{ id }, { q, starred: starredParam, private: privateParam, page: pageParam }] =
    await Promise.all([params, searchParams])

  const starredOnly = starredParam === '1'
  const hideDetails = privateParam === '1'
  const page = Number(pageParam) > 1 ? Number(pageParam) : 1

  const basePath = `/admin/participants/${id}`

  /**
   * The four controls compose, so each has to carry the other three rather than navigating
   * to a bare URL and silently dropping them. Changing a filter returns to page one: page
   * three of an unfiltered list is rarely page three of a filtered one.
   */
  const urlWith = (overrides: {
    q?: string
    starred?: boolean
    private?: boolean
    page?: number
  }) => {
    const next = new URLSearchParams()
    const term = 'q' in overrides ? overrides.q : q
    if (term) next.set('q', term)
    if (overrides.starred ?? starredOnly) next.set('starred', '1')
    if (overrides.private ?? hideDetails) next.set('private', '1')
    if (overrides.page && overrides.page > 1) next.set('page', String(overrides.page))
    const query = next.toString()
    return `${basePath}${query ? `?${query}` : ''}`
  }

  const supabase = await createClient()
  const desk = await loadEventDesk(supabase, id, { query: q, starredOnly, page })

  if (!desk) {
    notFound()
  }

  const { event, registrations, reviews, counts, starredTotal, totalPages } = desk
  const average = getAverageRating(event)
  const isPaidEvent = Boolean(event.price && event.price > 0)
  const filtered = Boolean(q) || starredOnly

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">{event.title}</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {formatEventWhen(event.starts_at, event.ends_at)} ·{' '}
            {event.is_online ? 'Online' : (event.venue ?? 'Venue to be announced')}
          </p>
        </div>
        <Link
          href="/admin/participants"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← All events
        </Link>
      </div>

      {/* The counts describe the filter, so a search doubles as "how many from X". */}
      <ParticipantStats
        counts={counts}
        capacity={filtered ? null : event.capacity}
        isPaidEvent={isPaidEvent}
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">Participants</h2>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {/* One switch for the whole list: names stay, everything that identifies a
                person beyond their name goes. For a screen the room can see. */}
            <Link
              href={urlWith({ private: !hideDetails })}
              aria-pressed={hideDetails}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${
                hideDetails
                  ? 'border-zinc-400 bg-zinc-900 text-zinc-50 dark:border-zinc-500 dark:bg-zinc-100 dark:text-zinc-900'
                  : 'border-black/8 text-zinc-600 hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]'
              }`}
            >
              {hideDetails ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {hideDetails ? 'Details hidden' : 'Hide details'}
            </Link>

            <Link
              href={urlWith({ starred: !starredOnly, page: 1 })}
              aria-pressed={starredOnly}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${
                starredOnly
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-black/8 text-zinc-600 hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${starredOnly ? 'fill-current' : ''}`} aria-hidden="true" />
              Starred
              {/* The whole event, not this page: a chip that counted the page would change
                  as you paged through, which is not what "how many are starred" means. */}
              <span className={starredOnly ? '' : 'text-zinc-400'}>{starredTotal}</span>
            </Link>

            {/* A plain GET form: no client JS, and the filtered view is a URL that can be
                handed to somebody else on the desk. Submitting drops `page`, which is what
                returning to the first result means. */}
            <form className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
              {starredOnly && <input type="hidden" name="starred" value="1" />}
              {hideDetails && <input type="hidden" name="private" value="1" />}
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={q ?? ''}
                placeholder="Name, email, phone, college"
                aria-label="Search participants"
                className={`${inputClass} pl-9`}
              />
            </form>
          </div>
        </div>

        {filtered && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {counts.total} of {event.registration_count}
            {starredOnly && ' starred'}
            {q && ` matching “${q}”`} ·{' '}
            <Link
              href={urlWith({ q: '', starred: false, page: 1 })}
              className="underline hover:no-underline"
            >
              clear
            </Link>
          </p>
        )}

        <ParticipantList
          registrations={registrations}
          eventId={event.id}
          slug={event.slug}
          isPaidEvent={isPaidEvent}
          // Read-only for everyone here, admins included. Editing an attendance sheet lives
          // on the admin registrations page; this console is for reading.
          manage={false}
          canStar
          hideDetails={hideDetails}
          emptyMessage={filtered ? 'No participants match that filter.' : 'Nobody has registered yet.'}
        />

        <Pagination
          currentPage={desk.page}
          totalPages={totalPages}
          basePath={basePath}
          searchParams={{
            q,
            starred: starredOnly ? '1' : undefined,
            private: hideDetails ? '1' : undefined,
          }}
        />

        {profile.role === 'admin' && (
          <Link
            href={`/admin/events/${event.id}/registrations`}
            className="self-start text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            Manage attendance and payments →
          </Link>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-medium text-zinc-950 dark:text-zinc-50">
          Feedback
          {average !== null && (
            <span className="flex items-center gap-1.5 text-base font-normal text-zinc-500 dark:text-zinc-400">
              <StarRating value={average} size="sm" />
              {average.toFixed(1)} from {event.feedback_count}
            </span>
          )}
        </h2>
        <FeedbackList reviews={reviews} eventId={event.id} slug={event.slug} />
      </section>
    </div>
  )
}
