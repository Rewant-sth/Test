import { NextResponse } from 'next/server'

import { isEmailConfigured, sendEmail } from '@/lib/email'
import { eventReviewRequestEmail } from '@/lib/email-templates'
import {
  REGISTRATION_EMAIL_EVENT_FIELDS,
  sendRegistrationConfirmation,
} from '@/lib/event-emails'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Resend's default ceiling is 2 requests a second, and this route sends in a loop. A tight
 * loop over a large event clears that easily and starts collecting 429s partway through the
 * list — the sends that fail stay unstamped and are retried tomorrow, so nothing is lost,
 * but half an event waiting a day for its mail is not what the schedule promises.
 *
 * 550ms rather than 500 leaves headroom for the clock skew between two machines counting the
 * same second.
 */
const SEND_INTERVAL_MS = 550

const pace = () => new Promise((resolve) => setTimeout(resolve, SEND_INTERVAL_MS))

/**
 * Pacing turns a big list into minutes of wall clock — 178 people is about a minute and a
 * half — so the loop has to know when to stop. It gives up well before the function's own
 * ceiling and leaves the rest unstamped, which is already the retry path: tomorrow's run
 * picks up exactly what this one did not reach.
 *
 * Being cut off mid-loop would also be safe, since every send is stamped as it happens. The
 * budget just makes it deliberate, and lets the response say how much is left.
 */
export const maxDuration = 300
const SEND_BUDGET_MS = 240_000

/**
 * The nightly mail cycle. Two passes, both driven by a per-registration stamp:
 *
 *   confirmations — registrations whose confirmation never went out, for events that have
 *                   not happened yet. The inline send in registerForEvent() swallows its
 *                   failures by design, so this is what makes a Resend blip recoverable
 *                   instead of a participant who silently never received the joining link.
 *   reviews       — everyone who registered for an event that has now finished.
 *
 * Vercel calls this on the schedule in vercel.json with `Authorization: Bearer
 * $CRON_SECRET`. Each registration is stamped once it is mailed, so a rerun — a retry, a
 * manual trigger, two overlapping invocations — only picks up what is still unstamped.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET is not set' }, { status: 500 })
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!isEmailConfigured()) {
    return NextResponse.json({ error: 'RESEND_API_KEY is not set' }, { status: 500 })
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set' }, { status: 500 })
  }

  const now = new Date().toISOString()
  const startedAt = Date.now()
  const outOfTime = () => Date.now() - startedAt > SEND_BUDGET_MS

  // ---- Confirmations -------------------------------------------------------------
  //
  // Only events still ahead of us. A confirmation for an event that already happened is
  // noise — it carries a joining link to something that is over — and those registrations
  // are covered by the review pass below instead.
  const { data: upcoming, error: upcomingError } = await supabase
    .from('events')
    .select(REGISTRATION_EMAIL_EVENT_FIELDS)
    .eq('status', 'published')
    .or(`ends_at.gte.${now},and(ends_at.is.null,starts_at.gte.${now})`)
    .order('starts_at', { ascending: true })
    .limit(50)

  if (upcomingError) {
    return NextResponse.json({ error: upcomingError.message }, { status: 500 })
  }

  let confirmed = 0
  let confirmFailed = 0

  for (const event of upcoming ?? []) {
    if (outOfTime()) break
    const { data: pending } = await supabase
      .from('event_registrations')
      .select('id, full_name, email, payment_status')
      .eq('event_id', event.id)
      .is('confirmation_email_sent_at', null)
      .not('email', 'is', null)

    for (const registration of pending ?? []) {
      if (outOfTime()) break
      await pace()
      const result = await sendRegistrationConfirmation({
        event,
        fullName: registration.full_name,
        to: registration.email!,
        // Late enough that an admin may already have marked the payment; the mail should
        // not go on asking for money that has been handed over.
        isPaid: registration.payment_status !== 'unpaid',
      })

      if (!result.ok) {
        // Left unstamped on purpose, so tomorrow's run tries this address again.
        confirmFailed += 1
        console.error(`Confirmation email failed for registration ${registration.id}: ${result.error}`)
        continue
      }

      await supabase
        .from('event_registrations')
        .update({ confirmation_email_sent_at: new Date().toISOString() })
        .eq('id', registration.id)

      confirmed += 1
    }
  }

  // ---- Review requests -----------------------------------------------------------
  //
  // Finished, published events only. A cancelled event has nothing to review, and the
  // review form itself is gated the same way by can_review_event().
  const { data: events, error: eventsError } = await supabase
    .from('events')
    .select('id, title, slug, starts_at, ends_at')
    .eq('status', 'published')
    .or(`ends_at.lt.${now},and(ends_at.is.null,starts_at.lt.${now})`)
    .order('starts_at', { ascending: false })
    .limit(50)

  if (eventsError) {
    return NextResponse.json({ error: eventsError.message }, { status: 500 })
  }

  let sent = 0
  let failed = 0

  for (const event of events ?? []) {
    if (outOfTime()) break
    const { data: registrations } = await supabase
      .from('event_registrations')
      .select('id, full_name, email')
      .eq('event_id', event.id)
      .is('review_email_sent_at', null)
      .not('email', 'is', null)

    if (!registrations || registrations.length === 0) continue

    for (const registration of registrations) {
      if (outOfTime()) break
      await pace()
      const { subject, text, html } = eventReviewRequestEmail(registration.full_name, event)
      const result = await sendEmail({ to: registration.email!, subject, text, html })

      if (!result.ok) {
        // Left unstamped on purpose, so the next run retries this address.
        failed += 1
        console.error(`Review email failed for registration ${registration.id}: ${result.error}`)
        continue
      }

      // Stamped immediately rather than in one batch at the end: if the function is cut
      // short mid-loop, everything already delivered stays delivered-once.
      await supabase
        .from('event_registrations')
        .update({ review_email_sent_at: new Date().toISOString() })
        .eq('id', registration.id)

      sent += 1
    }
  }

  return NextResponse.json({
    ok: true,
    events: events?.length ?? 0,
    sent,
    failed,
    confirmed,
    confirmFailed,
    // Truthy when the budget ran out with mail still queued. Everything unsent is unstamped,
    // so tomorrow's run continues from there.
    incomplete: outOfTime(),
  })
}
