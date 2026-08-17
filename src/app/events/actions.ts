'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'

import { requireUser } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { isEmailConfigured } from '@/lib/email'
import {
  REGISTRATION_EMAIL_EVENT_FIELDS,
  sendRegistrationConfirmation,
} from '@/lib/event-emails'
import { createClient } from '@/lib/supabase/server'

export type EventActionState = { error: string } | { success: string } | null

const registrationSchema = z.object({
  eventId: z.string().uuid(),
  slug: z.string().min(1),
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number is too long')
    .optional()
    .transform((v) => (v ? v : null)),
  college: z
    .string()
    .trim()
    .max(160, 'College name is too long')
    .optional()
    .transform((v) => (v ? v : null)),
  note: z
    .string()
    .trim()
    .max(500, 'Keep it under 500 characters')
    .optional()
    .transform((v) => (v ? v : null)),
})

const feedbackSchema = z.object({
  eventId: z.string().uuid(),
  slug: z.string().min(1),
  rating: z.coerce.number().int().min(1, 'Pick a rating').max(5),
  comment: z
    .string()
    .trim()
    .max(2000, 'Keep the review under 2000 characters')
    .optional()
    .transform((v) => (v ? v : null)),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

/**
 * Registering or reviewing changes the participant count and rating, which the event's own
 * page, the listing, and the landing page strip all show. Tagging the reads means this one
 * pair of calls reaches all three.
 */
function expireEvent(slug: string) {
  updateTag(tags.events)
  updateTag(tags.event(slug))
}

export async function registerForEvent(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const user = await requireUser()
  const parsed = registrationSchema.safeParse({
    eventId: field(formData, 'event_id'),
    slug: field(formData, 'slug'),
    fullName: field(formData, 'full_name'),
    phone: field(formData, 'phone'),
    college: field(formData, 'college'),
    note: field(formData, 'note'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  // The id comes back so a successful send can be stamped against this exact row; without
  // it the nightly sweep would have no way to tell a delivered confirmation from a missed
  // one, and would re-mail everybody.
  const { data: registration, error } = await supabase
    .from('event_registrations')
    .insert({
      event_id: parsed.data.eventId,
      user_id: user.id,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      college: parsed.data.college,
      note: parsed.data.note,
    })
    .select('id')
    .single()

  if (error) {
    // The BEFORE INSERT trigger raises messages written for a person to read
    // ("This event is full"), so they pass straight through.
    if (error.code === '23505') {
      return { error: 'You are already registered for this event.' }
    }
    return { error: error.message }
  }

  const emailed = await sendRegistrationEmail(
    parsed.data.eventId,
    registration.id,
    parsed.data.fullName,
    user.email
  )

  expireEvent(parsed.data.slug)
  return {
    success: emailed
      ? 'You are registered. Check your inbox — the full details are on their way.'
      : 'You are registered. See you there!',
  }
}

/**
 * The confirmation carries the joining link, which is deliberately absent from the public
 * event page. Failure is swallowed: the registration row is already committed and is what
 * actually reserves the seat, so a Resend outage must not read to the visitor as a failed
 * registration. The caller softens the success message instead.
 *
 * A miss is no longer final, though — the row is only stamped once Resend has accepted the
 * message, and /api/cron/event-review-emails sweeps up whatever is left unstamped.
 */
async function sendRegistrationEmail(
  eventId: string,
  registrationId: string,
  fullName: string,
  to: string | null
): Promise<boolean> {
  if (!to || !isEmailConfigured()) return false

  const supabase = await createClient()
  const { data: event } = await supabase
    .from('events')
    .select(REGISTRATION_EMAIL_EVENT_FIELDS)
    .eq('id', eventId)
    .maybeSingle()

  if (!event) return false

  const result = await sendRegistrationConfirmation({
    event,
    fullName,
    to,
    // A brand-new registration is always unpaid; an admin confirms payment by hand.
    isPaid: false,
  })

  if (!result.ok) {
    console.error(`Registration email failed for event ${eventId}: ${result.error}`)
    return false
  }

  // Stamped through a definer function: a registrant holds no UPDATE policy on this table.
  await supabase.rpc('mark_registration_confirmation_sent', { p_registration_id: registrationId })
  return true
}

export async function submitEventFeedback(
  _prevState: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const user = await requireUser()
  const parsed = feedbackSchema.safeParse({
    eventId: field(formData, 'event_id'),
    slug: field(formData, 'slug'),
    rating: field(formData, 'rating'),
    comment: field(formData, 'comment'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  // Upsert rather than insert: one review per attendee, and editing it should replace
  // the old one instead of failing on the unique constraint.
  const { error } = await supabase.from('event_feedback').upsert(
    {
      event_id: parsed.data.eventId,
      user_id: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    },
    { onConflict: 'event_id,user_id' }
  )

  if (error) {
    // RLS rejects a non-attendee, or anyone reviewing before the event is over, with a
    // policy violation rather than a message worth showing.
    if (error.code === '42501') {
      return { error: 'Only people who registered can review this event, once it is over.' }
    }
    return { error: error.message }
  }

  expireEvent(parsed.data.slug)
  return { success: 'Thanks for the feedback.' }
}

export async function deleteEventFeedback(formData: FormData): Promise<void> {
  const user = await requireUser()
  const eventId = formData.get('event_id') as string
  const slug = formData.get('slug') as string

  const supabase = await createClient()
  await supabase.from('event_feedback').delete().eq('event_id', eventId).eq('user_id', user.id)

  expireEvent(slug)
}
