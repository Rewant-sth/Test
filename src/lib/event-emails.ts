/**
 * Building and sending the registration confirmation, shared by the two paths that send it:
 * the inline send in registerForEvent(), and the nightly sweep that retries whatever the
 * inline send failed to deliver.
 *
 * Server-only — it reaches sendEmail(), which reads RESEND_API_KEY.
 */

import { buildEventIcs, type CalendarEvent } from '@/lib/calendar'
import { sendEmail } from '@/lib/email'
import { eventRegistrationEmail } from '@/lib/email-templates'
import { formatEventPrice, formatEventWhen } from '@/lib/events'

/**
 * The columns the confirmation reads. Exported as one string so the action and the cron
 * select the same shape — a missing column here would only surface as a blank line in a
 * sent email, which is the kind of bug nobody reports.
 */
export const REGISTRATION_EMAIL_EVENT_FIELDS =
  'id, title, slug, starts_at, ends_at, venue, is_online, online_url, price, payment_instructions'

export type RegistrationEmailEvent = {
  title: string
  slug: string
  starts_at: string
  ends_at: string | null
  venue: string | null
  is_online: boolean
  online_url: string | null
  price: number | null
  payment_instructions: string | null
}

export async function sendRegistrationConfirmation({
  event,
  fullName,
  to,
  isPaid,
}: {
  event: RegistrationEmailEvent
  fullName: string
  to: string
  /** Drives whether the mail still asks for payment; false for a brand-new registration. */
  isPaid: boolean
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const where = event.is_online ? 'Online' : (event.venue ?? 'Venue to be announced')
  const joinUrl = event.is_online ? event.online_url : null

  const calendar: CalendarEvent = {
    title: event.title,
    slug: event.slug,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    location: where,
    joinUrl,
    description: `Your registration for ${event.title} is confirmed.`,
  }

  const { subject, text, html } = eventRegistrationEmail(fullName, {
    title: event.title,
    slug: event.slug,
    when: formatEventWhen(event.starts_at, event.ends_at),
    where,
    joinUrl,
    priceLabel: formatEventPrice(event.price),
    paymentInstructions: event.payment_instructions,
    isPaid,
    calendar,
  })

  const result = await sendEmail({
    to,
    subject,
    text,
    html,
    // Named event.ics rather than something per-event: iOS keys the "Add to Calendar"
    // affordance off the type, and a generic name is what every client expects here.
    attachments: [
      {
        filename: 'event.ics',
        content: Buffer.from(buildEventIcs(calendar), 'utf8').toString('base64'),
        contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
      },
    ],
  })

  return result.ok ? { ok: true } : { ok: false, error: result.error }
}
