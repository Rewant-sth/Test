import type { Enums } from '@/lib/supabase/database.types'

// Every event is scheduled for a Nepali audience, so times are formatted in Nepal time
// regardless of where the visitor (or the server) sits. It also removes a whole class of
// hydration mismatch: a client component re-formatting the same timestamp in the browser's
// locale would disagree with the server's render.
export const EVENT_TIME_ZONE = 'Asia/Kathmandu'
const TIME_ZONE_LABEL = 'NPT'

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: EVENT_TIME_ZONE,
})

const shortDayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: EVENT_TIME_ZONE,
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: EVENT_TIME_ZONE,
})

const dayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: EVENT_TIME_ZONE,
})

// Nepal does not observe daylight saving, so the offset is a constant rather than
// something that has to be recomputed per date.
const NEPAL_UTC_OFFSET = '+05:45'

const dateTimeLocalFormatter = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: EVENT_TIME_ZONE,
})

/**
 * Timestamp → the "YYYY-MM-DDTHH:mm" a `datetime-local` input expects, read in Nepal time.
 * The admin form and the public pages therefore agree on what "10:00" means, whatever
 * time zone the admin's laptop is set to.
 */
export function toNepalDateTimeLocal(iso: string | null): string {
  if (!iso) return ''
  // 'sv-SE' formats as "2026-08-15 10:00"; the input wants a T separator.
  return dateTimeLocalFormatter.format(new Date(iso)).replace(' ', 'T')
}

/** The inverse: a naive "YYYY-MM-DDTHH:mm" from the form, pinned to Nepal time. */
export function fromNepalDateTimeLocal(value: string): string {
  return `${value}:00${NEPAL_UTC_OFFSET}`
}

/** "15 Aug 2026" — for cards and tables, where the weekday is noise. */
export function formatEventDay(startsAt: string): string {
  return shortDayFormatter.format(new Date(startsAt))
}

/** "Sat, 15 Aug 2026, 10:00 am – 1:00 pm NPT" — the full line for a detail page. */
export function formatEventWhen(startsAt: string, endsAt: string | null): string {
  const start = new Date(startsAt)
  const startText = `${dayFormatter.format(start)}, ${timeFormatter.format(start)}`

  if (!endsAt) return `${startText} ${TIME_ZONE_LABEL}`

  const end = new Date(endsAt)
  const sameDay = dayKeyFormatter.format(start) === dayKeyFormatter.format(end)

  return sameDay
    ? `${startText} – ${timeFormatter.format(end)} ${TIME_ZONE_LABEL}`
    : `${startText} → ${dayFormatter.format(end)}, ${timeFormatter.format(end)} ${TIME_ZONE_LABEL}`
}

/** Only the clock part: "10:00 am NPT". */
export function formatEventTime(startsAt: string): string {
  return `${timeFormatter.format(new Date(startsAt))} ${TIME_ZONE_LABEL}`
}

/** Free events store a null or zero price. */
export function formatEventPrice(price: number | null): string {
  return price && price > 0 ? `NPR ${price}` : 'Free'
}

export type EventPhase = 'cancelled' | 'live' | 'past' | 'upcoming'

/** The shape every helper here needs — a subset of the `events` row. */
export type EventTiming = {
  status: Enums<'event_status'>
  starts_at: string
  ends_at: string | null
}

export function getEventPhase(event: EventTiming, now: Date = new Date()): EventPhase {
  if (event.status === 'cancelled') return 'cancelled'

  const start = new Date(event.starts_at)
  if (now < start) return 'upcoming'

  // An event with no end time is treated as over once it has started, which is what the
  // review window in can_review_event() assumes too.
  const end = event.ends_at ? new Date(event.ends_at) : start
  return now <= end ? 'live' : 'past'
}

export const EVENT_PHASE_LABEL: Record<EventPhase, string> = {
  cancelled: 'Cancelled',
  live: 'Happening now',
  past: 'Finished',
  upcoming: 'Upcoming',
}

export type RegistrationGate =
  | { open: true }
  | { open: false; reason: string }

export type EventRegistrationWindow = EventTiming & {
  registration_opens_at: string | null
  registration_closes_at: string | null
  capacity: number | null
  registration_count: number
}

/**
 * The UI mirror of event_registrations_before_insert(). The trigger is the real gate —
 * this only decides what the button says, so the two must stay in step.
 */
export function getRegistrationGate(
  event: EventRegistrationWindow,
  now: Date = new Date()
): RegistrationGate {
  if (event.status === 'cancelled') return { open: false, reason: 'This event was cancelled.' }
  if (event.status !== 'published') return { open: false, reason: 'Registration is not open yet.' }

  if (event.registration_opens_at && now < new Date(event.registration_opens_at)) {
    return {
      open: false,
      reason: `Registration opens ${formatEventWhen(event.registration_opens_at, null)}.`,
    }
  }

  const closesAt = new Date(event.registration_closes_at ?? event.starts_at)
  if (closesAt < now) return { open: false, reason: 'Registration has closed.' }

  if (event.capacity !== null && event.registration_count >= event.capacity) {
    return { open: false, reason: 'This event is full.' }
  }

  return { open: true }
}

/** Null when nobody has reviewed yet, so callers can render "No ratings yet" instead of 0. */
export function getAverageRating(event: {
  rating_sum: number
  feedback_count: number
}): number | null {
  if (event.feedback_count === 0) return null
  return event.rating_sum / event.feedback_count
}

export function seatsLeft(event: { capacity: number | null; registration_count: number }): number | null {
  if (event.capacity === null) return null
  return Math.max(event.capacity - event.registration_count, 0)
}
