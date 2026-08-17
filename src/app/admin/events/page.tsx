import Link from 'next/link'
import { Star, Users } from 'lucide-react'

import { ConfirmTypedDeleteButton } from '@/components/confirm-typed-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { EVENT_PHASE_LABEL, formatEventDay, getAverageRating, getEventPhase } from '@/lib/events'
import { secondaryButtonClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { deleteEvent, setEventStatus, toggleEventFeatured } from './actions'

const STATUS_PILL: Record<string, string> = {
  published: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  draft: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export default async function AdminEventsPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: events } = await supabase
    .from('events')
    .select(
      'id, slug, title, starts_at, ends_at, status, is_featured, capacity, registration_count, feedback_count, rating_sum'
    )
    .order('starts_at', { ascending: false })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Events</h1>
        <Link href="/admin/events/new" className={secondaryButtonClass}>
          + New event
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="border-b border-black/8 text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
              <th className="py-2 pr-4 font-medium">Event</th>
              <th className="py-2 pr-4 font-medium">When</th>
              <th className="py-2 pr-4 font-medium">Participants</th>
              <th className="py-2 pr-4 font-medium">Rating</th>
              <th className="py-2 pr-4 font-medium">Status</th>
              <th className="py-2 pr-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(events ?? []).map((event) => {
              const rating = getAverageRating(event)
              return (
                <tr key={event.id} className="border-b border-black/8 dark:border-white/14.5">
                  <td className="py-2 pr-4">
                    <Link href={`/admin/events/${event.id}/edit`} className="font-medium hover:underline">
                      {event.title}
                    </Link>
                    {event.is_featured && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-sm text-accent">
                        <Star className="h-3 w-3 fill-current" />
                        Featured
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">
                    {formatEventDay(event.starts_at)}
                    <span className="block text-zinc-400">{EVENT_PHASE_LABEL[getEventPhase(event)]}</span>
                  </td>
                  <td className="py-2 pr-4">
                    <Link
                      href={`/admin/events/${event.id}/registrations`}
                      className="inline-flex items-center gap-1.5 text-zinc-600 hover:underline dark:text-zinc-300"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {event.registration_count}
                      {event.capacity !== null && (
                        <span className="text-zinc-400">/ {event.capacity}</span>
                      )}
                    </Link>
                  </td>
                  <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">
                    {rating !== null ? `${rating.toFixed(1)} (${event.feedback_count})` : '—'}
                  </td>
                  <td className="py-2 pr-4">
                    <span className={`rounded-full px-2 py-0.5 text-sm ${STATUS_PILL[event.status]}`}>
                      {event.status}
                    </span>
                  </td>
                  <td className="py-2 pr-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={setEventStatus}>
                        <input type="hidden" name="id" value={event.id} />
                        <input type="hidden" name="slug" value={event.slug} />
                        <input
                          type="hidden"
                          name="next_status"
                          value={event.status === 'published' ? 'draft' : 'published'}
                        />
                        <button type="submit" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
                          {event.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                      </form>
                      <form action={toggleEventFeatured}>
                        <input type="hidden" name="id" value={event.id} />
                        <input type="hidden" name="slug" value={event.slug} />
                        <input type="hidden" name="next_featured" value={String(!event.is_featured)} />
                        <button type="submit" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
                          {event.is_featured ? 'Unfeature' : 'Feature'}
                        </button>
                      </form>
                      <form action={deleteEvent}>
                        <input type="hidden" name="id" value={event.id} />
                        <input type="hidden" name="slug" value={event.slug} />
                        {/* Typed confirmation rather than a window.confirm(): deleting an
                            event takes its registrations and reviews with it, and those
                            are other people's data that no amount of admin work brings
                            back. */}
                        <ConfirmTypedDeleteButton
                          expected={event.title}
                          heading="Delete this event?"
                          consequence={`Its ${event.registration_count} ${
                            event.registration_count === 1 ? 'registration' : 'registrations'
                          } and ${event.feedback_count} ${
                            event.feedback_count === 1 ? 'review' : 'reviews'
                          } are deleted with it. This cannot be undone.`}
                        />
                      </form>
                    </div>
                  </td>
                </tr>
              )
            })}
            {(events ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-zinc-500 dark:text-zinc-400">
                  No events yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
