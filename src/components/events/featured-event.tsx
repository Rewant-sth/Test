import Image from 'next/image'
import Link from 'next/link'

import { EVENT_PHASE_LABEL, formatEventWhen, type EventPhase } from '@/lib/events'
import { primaryButton } from '@/lib/ui'
import type { Tables } from '@/lib/supabase/database.types'

export type FeaturedEventData = Pick<
  Tables<'events'>,
  | 'slug'
  | 'title'
  | 'summary'
  | 'poster_url'
  | 'banner_url'
  | 'venue'
  | 'is_online'
  | 'starts_at'
  | 'ends_at'
  | 'status'
  | 'price'
  | 'capacity'
  | 'registration_count'
>

/**
 * The announcement bar that sits above the hero. It is deliberately one short row: it is
 * the first thing on the page and must not push the hero below the fold.
 *
 * The whole bar is a single link to the event, so the Register control is a styled span
 * rather than a nested link — an anchor inside an anchor is invalid, and browsers recover
 * from it by splitting the outer one, which loses the click target on the rest of the row.
 */
// `phase` is a prop rather than something this computes: the bar renders in the static
// shell, and working out whether an event has finished means reading the clock, which a
// Server Component cannot do while prerendering. getFeaturedEvent() decides it instead.
export function FeaturedEvent({ event, phase }: { event: FeaturedEventData; phase: EventPhase }) {
  // The banner is the horizontal upload, so it survives this crop; a portrait poster is
  // the fallback and centre-crops acceptably at thumbnail size.
  const image = event.banner_url ?? event.poster_url
  const where = event.is_online ? 'Online' : event.venue

  return (
    <aside
      aria-label="Featured event"
      className="relative overflow-hidden border-b border-white/10 bg-zinc-950 dark:border-white/10 dark:bg-zinc-900"
    >
      {/* Blurred blobs drifting behind the copy. `overflow-hidden` on the bar is what keeps
          them from widening the page as they move, and the heavy blur is what stops the
          motion from reading as three circles sliding around. */}
      {/* Scaled with the bar — blobs sized for the old short strip left the extra height
          flat and unlit. */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="animate-blob-a absolute -top-28 -left-20 h-72 w-72 rounded-full bg-accent/45 blur-3xl" />
        <div className="animate-blob-b absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-accent/25 blur-3xl" />
        <div className="animate-blob-c absolute -top-24 -right-12 h-72 w-72 rounded-full bg-rose-500/25 blur-3xl" />
      </div>

      <Link
        href={`/events/${event.slug}`}
        className="relative mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-8 transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none sm:gap-7 sm:px-6 sm:py-11"
      >
        {image && (
          <Image
            src={image}
            alt=""
            width={512}
            height={256}
            sizes="16rem"
            // Dropped below sm: on a phone the enlarged Register control and the title
            // together leave no room for it, and the title is what has to survive.
            // Bounded by max-, not sized by fixed h/w: the image scales down to fit the
            // box and the box shrinks to the image, so a portrait poster and a wide banner
            // both keep their own shape here instead of being cropped to one.
            className="hidden max-h-28 w-auto max-w-56 shrink-0 rounded-xl shadow-lg shadow-black/40 sm:block lg:max-h-32 lg:max-w-64"
          />
        )}

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2 py-0.5 text-xs font-medium tracking-wide text-accent-foreground uppercase">
              <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              Featured event
            </span>
            <span className="hidden text-xs text-white/50 sm:inline">
              {EVENT_PHASE_LABEL[phase]}
            </span>

          </p>
          <p className="mt-1.5 line-clamp-2 text-xl font-semibold text-white sm:text-3xl">
            {event.title}
          </p>
          {/* `sm:line-clamp-2` rather than `sm:block`: line-clamp works by setting
              `display: -webkit-box`, so pairing it with a `block` at the same breakpoint
              would win on order and quietly turn the clamp off. Clamping is what reveals
              it here. */}
          <p className="mt-1 hidden text-sm text-white/60 sm:line-clamp-2 sm:text-base">
            {formatEventWhen(event.starts_at, event.ends_at)}
            {where && ` · ${where}`}
          </p>
        </div>

        <span className={`${primaryButton('2xl')} animate-cta-pulse shrink-0 font-semibold`}>
          {phase === 'past' || phase === 'cancelled' ? 'Details' : 'Register'}
        </span>
      </Link>
    </aside>
  )
}
