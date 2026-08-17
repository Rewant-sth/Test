import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays } from 'lucide-react'

import { EventCard, type EventCardData } from '@/components/events/event-card'
import { getEventPhase } from '@/lib/events'
import { getPublicEvents } from '@/lib/queries/events'

type Tab = 'upcoming' | 'past'

const TABS: { key: Tab; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past events' },
]

export const metadata: Metadata = {
  title: 'Events',
  description:
    'Mock tests, webinars, and workshops for Lok Sewa Aayog preparation — upcoming sessions and everything we have run before.',
  openGraph: {
    title: 'Events',
    description:
      'Mock tests, webinars, and workshops for Lok Sewa Aayog preparation — upcoming sessions and everything we have run before.',
    url: '/events',
  },
}

// The heading is static. The listing below it depends on both ?show and the current time
// — which of these events has finished — so it renders per request, over cached rows.
export default function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>
}) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Events</h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400">
          Mock tests, webinars, and workshops run by the AceLoksewa team.
        </p>
      </div>
      <Suspense fallback={<EventsSkeleton />}>
        <EventListing searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function EventListing({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>
}) {
  const params = await searchParams
  const tab: Tab = params.show === 'past' ? 'past' : 'upcoming'

  const events = (await getPublicEvents(200)) as EventCardData[]

  // Partitioned in JS rather than in two queries: "has it finished?" depends on ends_at
  // falling back to starts_at, which is exactly what getEventPhase() already encodes.
  const upcoming: EventCardData[] = []
  const past: EventCardData[] = []
  for (const event of events) {
    ;(getEventPhase(event) === 'past' ? past : upcoming).push(event)
  }
  // Soonest first for what is still to come; most recent first for the archive.
  upcoming.reverse()

  const shown = tab === 'past' ? past : upcoming

  return (
    <>
      <nav className="flex gap-1 border-b border-black/8 dark:border-white/14.5">
        {TABS.map(({ key, label }) => {
          const count = key === 'past' ? past.length : upcoming.length
          const active = key === tab
          return (
            <Link
              key={key}
              href={key === 'upcoming' ? '/events' : '/events?show=past'}
              aria-current={active ? 'page' : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-base font-medium transition-colors ${
                active
                  ? 'border-accent text-zinc-950 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50'
              }`}
            >
              {label}
              <span className="ml-1.5 text-sm text-zinc-400">{count}</span>
            </Link>
          )
        })}
      </nav>

      {shown.length > 0 ? (
        // items-start: posters keep their own height, so cards in a row differ. Without
        // this the grid stretches every card to the tallest one in its row.
        <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <CalendarDays className="h-8 w-8 text-zinc-300 dark:text-zinc-600" />
          <p className="text-base text-zinc-500 dark:text-zinc-400">
            {tab === 'past'
              ? 'No events have finished yet.'
              : 'Nothing scheduled right now — check back soon.'}
          </p>
          {tab === 'upcoming' && past.length > 0 && (
            <Link
              href="/events?show=past"
              className="text-base text-zinc-500 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              Browse past events
            </Link>
          )}
        </div>
      )}
    </>
  )
}

function EventsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-10 w-64 rounded bg-black/[.06] dark:bg-white/[.08]" />
      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="aspect-[4/5] w-full rounded-2xl bg-black/[.06] dark:bg-white/[.08]" />
        ))}
      </div>
    </div>
  )
}
