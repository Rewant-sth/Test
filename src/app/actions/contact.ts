'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { z } from 'zod'

import { contactInbox, isEmailConfigured, sendEmail } from '@/lib/email'
import { contactAutoReply, contactNotification } from '@/lib/email-templates'
import { RECAPTCHA_ACTION, verifyRecaptcha } from '@/lib/recaptcha'
import { createClient } from '@/lib/supabase/server'

/** `sentAt` distinguishes one success from the next, so "Send another" can dismiss the
 *  confirmation without suppressing the confirmation for the message after it. */
export type ContactState = { status: 'idle' | 'sent'; error?: string; sentAt?: number }

const contactSchema = z.object({
  // Trim before validating, so a pasted address with stray whitespace is not rejected.
  // (z.string().email() is the deprecated zod 3 spelling; zod 4 wants z.email().)
  email: z.string().trim().max(200).pipe(z.email('Enter a valid email address')),
  message: z
    .string()
    .trim()
    .min(5, 'Tell us a little more than that')
    .max(1000, 'Please keep it under 1000 characters'),
  // Honeypot: a real person never sees this field, so anything in it is a bot.
  website: z.string().max(0).optional(),
})

/**
 * A stable per-sender bucket for the rate limit. The raw IP is personal data we have no
 * use for, so only a salted hash is ever stored. CONTACT_HASH_SALT keeps that hash from
 * being reversible by rainbow table — the fallback keeps dev working without it.
 */
async function senderFingerprint(): Promise<string> {
  const requestHeaders = await headers()
  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = forwarded || requestHeaders.get('x-real-ip') || 'unknown'
  const salt = process.env.CONTACT_HASH_SALT ?? 'aceloksewa-contact'
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex')
}

export async function sendContactMessage(
  _prevState: ContactState,
  formData: FormData
): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    email: formData.get('email'),
    message: formData.get('message'),
    website: formData.get('website') ?? '',
  })

  if (!parsed.success) {
    // A tripped honeypot reports success — telling a bot it was caught only teaches it
    // to try again without the field.
    if (parsed.error.issues.some((issue) => issue.path[0] === 'website')) {
      return { status: 'sent', sentAt: Date.now() }
    }
    return { status: 'idle', error: parsed.error.issues[0].message }
  }

  const { email, message } = parsed.data

  // Before anything is stored or sent. A bot that fills the honeypot is answered with a
  // fake success above; one that avoids it is stopped here on its score.
  const captcha = await verifyRecaptcha(
    typeof formData.get('recaptcha_token') === 'string'
      ? (formData.get('recaptcha_token') as string)
      : null,
    RECAPTCHA_ACTION
  )
  if (captcha.outcome === 'fail') {
    console.warn('Contact form rejected by reCAPTCHA:', captcha.reason)
    return {
      status: 'idle',
      error: 'We could not verify that you are human. Please reload the page and try again.',
    }
  }

  // Recording comes first: the row is both the durable copy of the message and the thing
  // the limit counts, so a submission is never emailed without being counted.
  const supabase = await createClient()
  const { data: accepted, error: recordError } = await supabase.rpc('record_contact_message', {
    p_email: email,
    p_message: message,
    p_sender_hash: await senderFingerprint(),
  })

  if (recordError) {
    console.error('Contact form could not be recorded:', recordError.message)
    return { status: 'idle', error: 'Could not send your message. Please try again in a moment.' }
  }

  if (accepted === false) {
    // One message for two cases — a repeat of something already sent, and too many in an
    // hour. The database returns a plain boolean, and separating them would mostly serve
    // to tell a spammer which limit they hit.
    return {
      status: 'idle',
      error: 'We already have a message from you. Please try again in a little while.',
    }
  }

  if (!isEmailConfigured()) {
    console.error('Contact form submission dropped: RESEND_API_KEY is not set')
    return { status: 'idle', error: 'Messages are temporarily unavailable. Please try again later.' }
  }

  const notification = contactNotification(email, message)
  const result = await sendEmail({
    to: contactInbox,
    subject: notification.subject,
    text: notification.text,
    html: notification.html,
    // reply_to is what makes this useful: hitting reply in the inbox goes to the visitor,
    // not to the no-reply sending domain.
    replyTo: email,
  })

  if (!result.ok) {
    console.error('Contact form send failed:', result.error)
    return { status: 'idle', error: 'Could not send your message. Please try again in a moment.' }
  }

  // The acknowledgement is a courtesy, not the point of the submission. If it fails the
  // enquiry has already reached the inbox, so the visitor is still told it worked.
  const acknowledgement = contactAutoReply(message)
  const ack = await sendEmail({
    to: email,
    subject: acknowledgement.subject,
    text: acknowledgement.text,
    html: acknowledgement.html,
    // Someone who replies to the acknowledgement is answering us, so point it at the inbox.
    replyTo: contactInbox,
  })
  if (!ack.ok) {
    console.error('Contact auto-reply failed:', ack.error)
  }

  return { status: 'sent', sentAt: Date.now() }
}
