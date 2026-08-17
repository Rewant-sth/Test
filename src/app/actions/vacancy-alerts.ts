'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { z } from 'zod'

import { isEmailConfigured, sendEmail } from '@/lib/email'
import { vacancySubscriptionConfirmEmail } from '@/lib/email-templates'
import { RECAPTCHA_ACTION, verifyRecaptcha } from '@/lib/recaptcha'
import { siteUrl } from '@/lib/site'
import { createClient } from '@/lib/supabase/server'

/** `sentAt` distinguishes one success from the next, matching the contact form's state. */
export type VacancyAlertState = { status: 'idle' | 'sent'; error?: string; sentAt?: number }

const subscribeSchema = z.object({
  email: z.string().trim().max(200).pipe(z.email('Enter a valid email address')),
  // Honeypot: a real person never sees this field, so anything in it is a bot.
  website: z.string().max(0).optional(),
})

/** Same construction as the contact form's, so the two rate limits bucket consistently. */
async function senderFingerprint(): Promise<string> {
  const requestHeaders = await headers()
  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = forwarded || requestHeaders.get('x-real-ip') || 'unknown'
  const salt = process.env.CONTACT_HASH_SALT ?? 'aceloksewa-contact'
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex')
}

/**
 * Step one of a confirmed opt-in. Records the address as pending and mails it a link;
 * nothing else is ever sent until that link is clicked.
 *
 * Every outcome that is not a validation error reports the same success message. An address
 * already on the list, an address that was never confirmed, a fresh one — telling them apart
 * on screen would turn this box into a way to check whether someone is subscribed.
 */
export async function subscribeToVacancyAlerts(
  _prevState: VacancyAlertState,
  formData: FormData
): Promise<VacancyAlertState> {
  const parsed = subscribeSchema.safeParse({
    email: formData.get('email'),
    website: formData.get('website') ?? '',
  })

  if (!parsed.success) {
    // A tripped honeypot reports success — telling a bot it was caught only teaches it to
    // try again without the field.
    if (parsed.error.issues.some((issue) => issue.path[0] === 'website')) {
      return { status: 'sent', sentAt: Date.now() }
    }
    return { status: 'idle', error: parsed.error.issues[0].message }
  }

  const { email } = parsed.data

  const captcha = await verifyRecaptcha(
    typeof formData.get('recaptcha_token') === 'string'
      ? (formData.get('recaptcha_token') as string)
      : null,
    RECAPTCHA_ACTION
  )
  if (captcha.outcome === 'fail') {
    console.warn('Vacancy subscribe rejected by reCAPTCHA:', captcha.reason)
    return {
      status: 'idle',
      error: 'We could not verify that you are human. Please reload the page and try again.',
    }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('record_vacancy_subscription', {
    p_email: email,
    p_sender_hash: await senderFingerprint(),
  })

  if (error) {
    console.error('Vacancy subscription could not be recorded:', error.message)
    return { status: 'idle', error: 'Could not sign you up. Please try again in a moment.' }
  }

  const outcome = data as { status: 'created' | 'resent' | 'already' | 'limited'; token?: string }

  if (outcome.status === 'limited') {
    return {
      status: 'idle',
      error: 'Too many sign-ups from here just now. Please try again in a little while.',
    }
  }

  // Already confirmed. Sending another confirmation would be mail they did not ask for, and
  // saying so would confirm the address is on the list.
  if (outcome.status === 'already' || !outcome.token) {
    return { status: 'sent', sentAt: Date.now() }
  }

  if (!isEmailConfigured()) {
    console.error('Vacancy confirmation dropped: RESEND_API_KEY is not set')
    return { status: 'idle', error: 'Sign-ups are temporarily unavailable. Please try again later.' }
  }

  const confirmation = vacancySubscriptionConfirmEmail(
    `${siteUrl}/vacancies/confirm?token=${outcome.token}`
  )
  const result = await sendEmail({
    to: email,
    subject: confirmation.subject,
    text: confirmation.text,
    html: confirmation.html,
  })

  if (!result.ok) {
    // The row stays pending, so trying again resends the same link rather than stranding
    // the address in a state it cannot leave.
    console.error('Vacancy confirmation send failed:', result.error)
    return { status: 'idle', error: 'Could not send the confirmation email. Please try again.' }
  }

  return { status: 'sent', sentAt: Date.now() }
}

/**
 * Both of the token actions below are POST-only, reached by a button on a landing page
 * rather than by the emailed link itself.
 *
 * The reason is mail clients. Gmail, Outlook and most corporate scanners fetch every link
 * in a message before a human sees it, and a GET that changed state would mean addresses
 * confirming themselves — which is precisely the thing confirmed opt-in exists to prevent —
 * and readers being unsubscribed by their own spam filter. A scanner does not submit forms.
 */

export type TokenActionState = { status: 'idle' | 'done'; error?: string }

const tokenSchema = z.string().trim().length(64, 'That link is not valid')

export async function confirmVacancyAlerts(
  _prevState: TokenActionState,
  formData: FormData
): Promise<TokenActionState> {
  const parsed = tokenSchema.safeParse(formData.get('token'))
  if (!parsed.success) {
    return { status: 'idle', error: 'That confirmation link is not valid or has expired.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('confirm_vacancy_subscription', {
    p_token: parsed.data,
  })

  if (error) {
    console.error('Vacancy confirmation failed:', error.message)
    return { status: 'idle', error: 'Could not confirm your subscription. Please try again.' }
  }

  if (data !== true) {
    return { status: 'idle', error: 'That confirmation link is not valid or has expired.' }
  }

  return { status: 'done' }
}

export async function unsubscribeVacancyAlerts(
  _prevState: TokenActionState,
  formData: FormData
): Promise<TokenActionState> {
  const parsed = tokenSchema.safeParse(formData.get('token'))
  // An unrecognised token still reports success: the address is not receiving alerts
  // either way, and saying "no such subscription" tells whoever is probing that a token
  // they hold is live.
  if (!parsed.success) {
    return { status: 'done' }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('unsubscribe_vacancy', { p_token: parsed.data })

  if (error) {
    console.error('Vacancy unsubscribe failed:', error.message)
    return { status: 'idle', error: 'Could not unsubscribe you. Please try again in a moment.' }
  }

  return { status: 'done' }
}
