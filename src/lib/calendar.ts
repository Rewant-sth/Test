/**
 * Calendar invites for event registration mail.
 *
 * Two mechanisms, because no single one reaches everybody:
 *
 * - An `.ics` attachment. Apple Mail on iPhone and macOS recognises the MIME type and
 *   offers "Add to Calendar" straight from the message, and Outlook does the same. This
 *   is also the only route that works offline, or once the mail is forwarded.
 * - A Google Calendar pre-fill link. Gmail's web client does not act on a PUBLISH-method
 *   attachment the way Apple Mail does, so Google users get an explicit button instead.
 *
 * Times go out as UTC (`...Z`), not as a Nepal-local time plus a VTIMEZONE block. The
 * instant is unambiguous either way, and every client renders it in the reader's own zone,
 * which is what someone joining an online event from abroad actually wants.
 */

import { siteUrl } from '@/lib/site'

export type CalendarEvent = {
  title: string
  slug: string
  startsAt: string
  /** Events are allowed to omit an end time; see DEFAULT_DURATION_MS. */
  endsAt: string | null
  /** Venue name, or 'Online'. */
  location: string
  /** Only ever passed for a registrant's own copy — it is not public. */
  joinUrl: string | null
  description: string
}

/**
 * What an event with no end time is assumed to run for. A zero-length entry collapses to a
 * point in most calendar UIs and is easy to scroll past, so it gets a visible block instead.
 */
const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000

/** "2026-08-08T12:45:00Z" → "20260808T124500Z", the only form both formats accept. */
function toStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function windowOf(event: CalendarEvent): { start: Date; end: Date } {
  const start = new Date(event.startsAt)
  const end = event.endsAt
    ? new Date(event.endsAt)
    : new Date(start.getTime() + DEFAULT_DURATION_MS)
  return { start, end }
}

/** The body text both formats share: what it is, where, and how to get in. */
function bodyText(event: CalendarEvent): string {
  return [
    event.description,
    event.joinUrl ? `Joining link: ${event.joinUrl}` : null,
    `Event page: ${eventUrl(event.slug)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

function eventUrl(slug: string): string {
  return `${siteUrl}/events/${slug}`
}

/**
 * RFC 5545 §3.3.11: backslash, semicolon and comma are delimiters inside a property value
 * and have to be escaped, and a literal newline is written as `\n`. Miss one and the whole
 * VEVENT is rejected — clients do not partially parse.
 */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/**
 * RFC 5545 §3.1: no content line may exceed 75 octets. Longer lines are broken and each
 * continuation begins with a single space. Folding counts bytes rather than characters
 * because a Devanagari event title is multi-byte, and splitting mid-sequence produces
 * mojibake in the calendar entry.
 */
function foldLine(line: string): string {
  const bytes = Buffer.from(line, 'utf8')
  if (bytes.length <= 75) return line

  const chunks: string[] = []
  let offset = 0
  let limit = 75
  while (offset < bytes.length) {
    // Walk back off a partial UTF-8 sequence: continuation bytes are 0b10xxxxxx.
    let end = Math.min(offset + limit, bytes.length)
    while (end > offset && end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--
    chunks.push(bytes.subarray(offset, end).toString('utf8'))
    offset = end
    limit = 74 // continuation lines spend one octet on the leading space
  }
  return chunks.join('\r\n ')
}

/** An `.ics` file for one event. CRLF endings are required, not stylistic. */
export function buildEventIcs(event: CalendarEvent): string {
  const { start, end } = windowOf(event)
  // Host-scoped so two calendars never collide, and stable per event so a second send
  // updates the existing entry instead of adding a duplicate alongside it.
  const uid = `event-${event.slug}@${siteUrl.replace(/^https?:\/\//, '')}`

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AceLoksewa//Events//EN',
    'CALSCALE:GREGORIAN',
    // PUBLISH, not REQUEST: REQUEST asks the recipient to RSVP to an ORGANIZER address,
    // and the from-address here is a no-reply that cannot collect replies. PUBLISH is
    // "here is an event, keep it if you like", which is what this actually is.
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toStamp(new Date())}`,
    `DTSTART:${toStamp(start)}`,
    `DTEND:${toStamp(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(bodyText(event))}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `URL:${escapeIcsText(event.joinUrl ?? eventUrl(event.slug))}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(event.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return lines.map(foldLine).join('\r\n')
}

/** The pre-filled "add this" link for Google Calendar's web UI. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const { start, end } = windowOf(event)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toStamp(start)}/${toStamp(end)}`,
    details: bodyText(event),
    location: event.location,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
