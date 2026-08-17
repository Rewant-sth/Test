import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'

import { FeedbackList } from '@/components/events/feedback-list'
import { ParticipantList } from '@/components/events/participant-list'
import { ParticipantStats } from '@/components/events/participant-stats'
import { StarRating } from '@/components/events/star-rating'
import { Pagination } from '@/components/pagination'
import { requireAdminPage } from '@/lib/auth'
import { formatEventWhen, getAverageRating } from '@/lib/events'
import { loadEventDesk } from '@/lib/participants'
import { createClient } from '@/lib/supabase/server'

export default async function EventRegistrationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ private?: string; page?: string }>
}) {
  await requireAdminPage()

  const [{ id }, { private: privateParam, page: pageParam }] = await Promise.all([
    params,
    searchParams,
  ])
  const hideDetails = privateParam === '1'
  const page = Number(pageParam) > 1 ? Number(pageParam) : 1

  const basePath = `/admin/events/${id}/registrations`
  const supabase = await createClient()
  const desk = await loadEventDesk(supabase, id, { page })

  if (!desk) {
    notFound()
  }

  const { event, registrations, reviews, counts, totalPages } = desk
  const average = getAverageRating(event)
  const isPaidEvent = Boolean(event.price && event.price > 0)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">{event.title}</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {formatEventWhen(event.starts_at, event.ends_at)}
          </p>
        </div>
        <Link
          href={`/admin/events/${id}/edit`}
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to the event
        </Link>
      </div>

      <ParticipantStats counts={counts} capacity={event.capacity} isPaidEvent={isPaidEvent} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">Participants</h2>

          {/* Same switch as the read-only console: this page gets shown on a projector just
              as often, and the controls next to each row are no reason to make somebody
              leave it to hide a column of phone numbers. */}
          <Link
            href={hideDetails ? basePath : `${basePath}?private=1`}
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
        </div>

        <ParticipantList
          registrations={registrations}
          eventId={event.id}
          slug={event.slug}
          isPaidEvent={isPaidEvent}
          manage
          canStar
          hideDetails={hideDetails}
        />

        <Pagination
          currentPage={desk.page}
          totalPages={totalPages}
          basePath={basePath}
          searchParams={{ private: hideDetails ? '1' : undefined }}
        />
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
        <FeedbackList reviews={reviews} eventId={event.id} slug={event.slug} manage />
      </section>
    </div>
  )
}
