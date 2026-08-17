import Image from 'next/image'
import Link from 'next/link'
import { CalendarDays, MapPin, Users } from 'lucide-react'

import { StarRating } from '@/components/events/star-rating'
import {
  EVENT_PHASE_LABEL,
  formatEventDay,
  formatEventPrice,
  formatEventTime,
  getAverageRating,
  getEventPhase,
} from '@/lib/events'
import { cardClass } from '@/lib/ui'
import type { Tables } from '@/lib/supabase/database.types'

export type EventCardData = Pick<
  Tables<'events'>,
  | 'id'
  | 'slug'
  | 'title'
  | 'summary'
  | 'poster_url'
  | 'venue'
  | 'is_online'
  | 'starts_at'
  | 'ends_at'
  | 'status'
  | 'price'
  | 'registration_count'
  | 'feedback_count'
  | 'rating_sum'
>

const PHASE_PILL: Record<string, string> = {
  upcoming: 'bg-accent/15 text-accent',
  live: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  past: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export function EventCard({ event }: { event: EventCardData }) {
  const phase = getEventPhase(event)
  const rating = getAverageRating(event)

  return (
    <Link
      href={`/events/${event.slug}`}
      // No h-full: cards size to their own poster now that posters keep their own shape,
      // and a stretched card would put a gap between the image and the text under it.
      className={`${cardClass} flex flex-col gap-0 overflow-hidden p-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/[.05] dark:hover:shadow-black/25`}
    >
      {event.poster_url ? (
        // Rendered at the poster's own ratio — no aspect box, no object-cover. A fixed 4:5
        // crop silently cut the top off anything taller, which on a poster is usually the
        // title. The trade is a ragged grid, which is why the grid aligns to the top.
        // width/height are only the box next/image reserves; h-auto lets the real ratio win.
        <Image
          src={event.poster_url}
          alt=""
          width={640}
          height={800}
          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 50vw, 100vw"
          className={`h-auto w-full ${phase === 'cancelled' ? 'opacity-60 grayscale' : ''}`}
        />
      ) : (
        <div className="flex aspect-[4/5] w-full items-center justify-center rounded-t-xl bg-zinc-100 dark:bg-zinc-800">
          <CalendarDays className="h-8 w-8 text-zinc-300 dark:text-zinc-600" />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${PHASE_PILL[phase]}`}>
            {EVENT_PHASE_LABEL[phase]}
          </span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            {formatEventDay(event.starts_at)}
          </span>
        </div>

        <h3 className="line-clamp-2 text-lg font-medium break-words text-zinc-950 dark:text-zinc-50">
          {event.title}
        </h3>

        {event.summary && (
          <p className="line-clamp-2 text-base break-words text-zinc-500 dark:text-zinc-400">
            {event.summary}
          </p>
        )}

        <p className="flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {event.is_online ? 'Online' : (event.venue ?? 'Venue to be announced')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{formatEventTime(event.starts_at)}</span>
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 text-sm text-zinc-400">
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {event.registration_count}{' '}
            {event.registration_count === 1 ? 'participant' : 'participants'}
          </span>
          {rating !== null ? (
            <span className="flex items-center gap-1.5">
              <StarRating
                value={rating}
                size="sm"
                label={`Rated ${rating.toFixed(1)} out of 5 by ${event.feedback_count} attendees`}
              />
              {rating.toFixed(1)}
            </span>
          ) : (
            <span>{formatEventPrice(event.price)}</span>
          )}
        </div>
      </div>
    </Link>
  )
}
