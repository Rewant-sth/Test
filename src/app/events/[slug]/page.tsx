import { Suspense } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, Mail, MapPin, Ticket, Users } from 'lucide-react'

import { AuthorByline } from '@/components/author-byline'
import { EventCountdown } from '@/components/events/event-countdown'
import { FeedbackSection, type EventReview } from '@/components/events/feedback-section'
import { RegisterPanel } from '@/components/events/register-panel'
import { ShareButton } from '@/components/share-button'
import { getCurrentProfile } from '@/lib/auth'
import {
  EVENT_PHASE_LABEL,
  formatEventPrice,
  formatEventWhen,
  getEventPhase,
  getRegistrationGate,
  seatsLeft,
} from '@/lib/events'
import {
  getEventReviews,
  getPublicEvent,
  getPublicEventSlugs,
} from '@/lib/queries/events'
import { NO_SUCH_SLUG, orPlaceholder } from '@/lib/static-params'
import { toShareDescription } from '@/lib/site'
import { cardClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

const PHASE_PILL: Record<string, string> = {
  upcoming: 'bg-accent/15 text-accent',
  live: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  past: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

/** Every visible event gets a static shell at build time. */
export async function generateStaticParams() {
  const slugs = await getPublicEventSlugs()
  return orPlaceholder(
    slugs.map((slug) => ({ slug })),
    { slug: NO_SUCH_SLUG }
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const event = await getPublicEvent(slug)

  if (!event) return {}

  const description = toShareDescription(
    event.summary,
    'An AceLoksewa event for Lok Sewa Aayog exam preparation.'
  )
  const images = event.poster_url ? [event.poster_url] : undefined

  return {
    title: event.title,
    description,
    openGraph: {
      type: 'article',
      title: event.title,
      description,
      url: `/events/${slug}`,
      images,
    },
    twitter: {
      card: images ? 'summary_large_image' : 'summary',
      title: event.title,
      description,
      images,
    },
  }
}

/**
 * The page body is deferred rather than prerendered: almost everything on it turns on
 * either the clock (which phase the event is in, whether registration is open) or the
 * viewer (are they registered, may they review). Caching the rendered output would pin
 * a "Happening now" badge to whatever was true when the entry was written, so only the
 * underlying rows are cached and the time- and viewer-dependent logic runs per request.
 */
export default function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  return (
    <Suspense fallback={<EventDetailSkeleton />}>
      <EventDetail params={params} />
    </Suspense>
  )
}

async function EventDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const [cachedEvent, profile] = await Promise.all([getPublicEvent(slug), getCurrentProfile()])

  // A draft is visible only to an admin, so it never enters the shared cache; fall back to
  // the session client, where RLS decides. Covers both "no such event" and "not published".
  const supabase = await createClient()
  let event = cachedEvent
  if (!event) {
    const { data } = await supabase
      .from('events')
      .select('*, exam_category:exam_categories(name), host:authors(name, role, avatar_url)')
      .eq('slug', slug)
      .maybeSingle()
    event = data
  }

  if (!event) {
    notFound()
  }

  const [reviews, { data: registration }] = await Promise.all([
    getEventReviews(event.id, slug),
    // RLS narrows this to the viewer's own row, so it answers "am I registered?".
    profile
      ? supabase
          .from('event_registrations')
          .select('full_name, payment_status')
          .eq('event_id', event.id)
          .eq('user_id', profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const phase = getEventPhase(event)
  const gate = getRegistrationGate(event)
  const remaining = seatsLeft(event)
  const isOver = phase === 'past'
  const canReview = Boolean(profile && registration && isOver && event.status === 'published')

  let reviewClosedReason: string | null = null
  if (!canReview && event.status === 'published') {
    if (!isOver) reviewClosedReason = 'Reviews open once the event is over.'
    else if (!profile) reviewClosedReason = 'Only people who registered can review this event.'
    else if (!registration) reviewClosedReason = 'Only people who registered can review this event.'
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <Link
        href="/events"
        className="flex items-center gap-1.5 text-base text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
      >
        <ArrowLeft className="h-4 w-4" />
        All events
      </Link>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,24rem)_1fr] lg:gap-10 xl:grid-cols-[minmax(0,28rem)_1fr]">
        <div className="flex flex-col gap-5">
          {event.poster_url ? (
            // No fixed aspect ratio here, unlike the card grid: a poster is the point of
            // this page, and cropping every upload to 4:5 cut the top off anything taller.
            // width/height are the intrinsic box next/image reserves; h-auto lets the real
            // ratio win once it loads, so tall posters are still shown whole.
            <Image
              src={event.poster_url}
              alt={`Poster for ${event.title}`}
              width={896}
              height={1120}
              sizes="(min-width: 1280px) 28rem, (min-width: 768px) 24rem, 100vw"
              priority
              className={`h-auto w-full rounded-2xl shadow-xl shadow-black/10 dark:shadow-black/50 ${
                phase === 'cancelled' ? 'opacity-60 grayscale' : ''
              }`}
            />
          ) : (
            <div className="flex aspect-[4/5] w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent/20 to-accent/5">
              <CalendarDays className="h-12 w-12 text-accent" />
            </div>
          )}

          <RegisterPanel
            eventId={event.id}
            slug={event.slug}
            isSignedIn={Boolean(profile)}
            defaultName={profile?.displayName ?? ''}
            registration={
              registration
                ? {
                    fullName: registration.full_name,
                    isPaid:
                      registration.payment_status === 'paid' ||
                      registration.payment_status === 'waived',
                  }
                : null
            }
            closedReason={gate.open ? null : gate.reason}
            seatsLeft={remaining}
            priceLabel={formatEventPrice(event.price)}
            paymentInstructions={
              event.price && event.price > 0 ? event.payment_instructions : null
            }
            eventTitle={event.title}
            whenLabel={formatEventWhen(event.starts_at, event.ends_at)}
            whereLabel={event.is_online ? 'Online' : (event.venue ?? 'a venue we will confirm')}
            isOnline={event.is_online}
            viewerEmail={profile?.email ?? null}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${PHASE_PILL[phase]}`}>
              {EVENT_PHASE_LABEL[phase]}
            </span>
            {event.exam_category && (
              <span className="text-sm text-zinc-400">{event.exam_category.name}</span>
            )}
            {event.status === 'draft' && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Draft — only admins can see this
              </span>
            )}
          </div>

          <h1 className="text-3xl font-semibold break-words text-zinc-950 sm:text-4xl dark:text-zinc-50">
            {event.title}
          </h1>

          {event.summary && (
            <p className="text-lg text-zinc-600 dark:text-zinc-400">{event.summary}</p>
          )}

          {phase === 'cancelled' && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-base text-red-800 dark:bg-red-950 dark:text-red-200">
              This event has been cancelled.
            </p>
          )}

          <div className={`${cardClass} flex flex-col gap-3`}>
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div className="flex flex-col gap-2">
                <span className="text-zinc-800 dark:text-zinc-200">
                  {formatEventWhen(event.starts_at, event.ends_at)}
                </span>
                {phase === 'upcoming' && <EventCountdown startsAt={event.starts_at} />}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="text-zinc-800 dark:text-zinc-200">
                {event.is_online ? 'Online' : (event.venue ?? 'Venue to be announced')}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="text-zinc-800 dark:text-zinc-200">
                {event.registration_count}{' '}
                {event.registration_count === 1 ? 'participant' : 'participants'}
                {event.capacity !== null && (
                  <span className="text-zinc-500 dark:text-zinc-400"> of {event.capacity}</span>
                )}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="text-zinc-800 dark:text-zinc-200">
                {formatEventPrice(event.price)}
              </span>
            </div>

            {/* The joining link is not rendered here at all — it is emailed on
                registration, so the only place it exists is an inbox that signed up. */}
            {event.is_online && event.online_url && registration && phase !== 'past' && (
              <p className="flex items-start gap-2.5 text-base text-zinc-500 dark:text-zinc-400">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                The joining link is in your registration email.
              </p>
            )}
          </div>

          {event.host && (
            <AuthorByline
              name={event.host.name}
              role={event.host.role}
              avatarUrl={event.host.avatar_url}
            />
          )}

          {event.description && (
            <div className="break-words whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
              {event.description}
            </div>
          )}

          <div>
            <ShareButton title={event.title} />
          </div>
        </div>
      </div>

      <FeedbackSection
        eventId={event.id}
        slug={event.slug}
        reviews={reviews as EventReview[]}
        totals={{ feedback_count: event.feedback_count, rating_sum: event.rating_sum }}
        viewerId={profile?.id ?? null}
        canReview={canReview}
        reviewClosedReason={reviewClosedReason}
      />
    </div>
  )
}

function EventDetailSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 animate-pulse flex-col gap-8 px-4 py-8 sm:px-6"
      aria-hidden="true"
    >
      <div className="h-5 w-28 rounded bg-black/[.06] dark:bg-white/[.08]" />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,24rem)_1fr] lg:gap-10 xl:grid-cols-[minmax(0,28rem)_1fr]">
        <div className="aspect-[4/5] w-full rounded-2xl bg-black/[.06] dark:bg-white/[.08]" />
        <div className="flex flex-col gap-4">
          <div className="h-10 w-3/4 rounded bg-black/[.06] dark:bg-white/[.08]" />
          <div className="h-6 w-full rounded bg-black/[.06] dark:bg-white/[.08]" />
          <div className="h-40 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
        </div>
      </div>
    </div>
  )
}
