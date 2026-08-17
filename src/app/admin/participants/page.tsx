import Link from 'next/link'
import { CalendarDays, MapPin, MessageSquareText, Star, Users } from 'lucide-react'

import { requireParticipantAccessPage } from '@/lib/auth'
import { EVENT_PHASE_LABEL, formatEventWhen, getEventPhase } from '@/lib/events'
import { getPublicEvents } from '@/lib/queries/events'
import { createClient } from '@/lib/supabase/server'

/**
 * The read-only console. An event_viewer sees exactly this and the page under it; an admin
 * gets the same list as a quicker way in than /admin/events, which is built for editing.
 */
export default async function ParticipantsIndexPage() {
  await requireParticipantAccessPage()

  const supabase = await createClient()
  // head:true — the badge wants the number, not the rows.
  const { count: starCount } = await supabase
    .from('event_question_stars')
    .select('registration_id', { count: 'exact', head: true })

  // The same cached list the public pages read, rather than a fresh query per request: this
  // is public data, `tags.events` already invalidates it, and every admin edit already calls
  // updateTag(tags.events). Drafts are excluded there too, which is what this page wants.
  const events = await getPublicEvents(60)

  const sorted = [...(events ?? [])].sort((a, b) => {
    const phaseRank = (event: typeof a) => (getEventPhase(event) === 'past' ? 1 : 0)
    const rankDiff = phaseRank(a) - phaseRank(b)
    if (rankDiff !== 0) return rankDiff
    // Upcoming counts up towards the next one; past counts back from the most recent.
    return phaseRank(a) === 0
      ? new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
      : new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Participants</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Who has registered for each event, what they asked, and what they said afterwards.
          </p>
        </div>
        <Link
          href="/admin/participants/starred"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]"
        >
          <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          Starred questions
          {starCount !== null && starCount > 0 && <span className="text-zinc-400">{starCount}</span>}
        </Link>
      </div>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          No events yet.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sorted.map((event) => {
            const phase = getEventPhase(event)

            return (
              <li key={event.id}>
                <Link
                  href={`/admin/participants/${event.id}`}
                  className="flex h-full flex-col gap-2 rounded-xl border border-black/8 p-4 transition-colors hover:bg-black/[.02] dark:border-white/14.5 dark:hover:bg-white/[.03]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium text-zinc-950 dark:text-zinc-50">
                      {event.title}
                    </span>
                    <span className="shrink-0 rounded-full bg-black/[.05] px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-white/[.08] dark:text-zinc-300">
                      {EVENT_PHASE_LABEL[phase]}
                    </span>
                  </div>

                  <span className="flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {formatEventWhen(event.starts_at, event.ends_at)}
                  </span>
                  <span className="flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {event.is_online ? 'Online' : (event.venue ?? 'Venue to be announced')}
                  </span>

                  <span className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-sm text-zinc-600 dark:text-zinc-300">
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {event.registration_count}
                      {event.capacity !== null && (
                        <span className="text-zinc-400">/ {event.capacity}</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                      {event.feedback_count}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
