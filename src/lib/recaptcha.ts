/**
 * reCAPTCHA v3 verification.
 *
 * v3 never challenges anyone — it returns a 0-1 score and leaves the policy to us. The
 * token is single-use and expires after two minutes, so a form left open in a tab needs a
 * fresh one; the client re-executes on submit rather than at page load for exactly that
 * reason.
 */

const VERIFY_ENDPOINT = 'https://www.google.com/recaptcha/api/siteverify'

/** The action name minted by the client and asserted by the server. One source of truth:
 *  a mismatch here fails every submission. It cannot live in the 'use server' module,
 *  which may only export async functions. */
export const RECAPTCHA_ACTION = 'contact_form'

/** Google's own suggested starting point. Below this is very likely automated. */
const MIN_SCORE = 0.5

export type RecaptchaVerdict =
  | { outcome: 'pass' }
  /** Not configured — the caller decides whether to fall back to its other defences. */
  | { outcome: 'skipped' }
  | { outcome: 'fail'; reason: string }

export function isRecaptchaConfigured(): boolean {
  return Boolean(process.env.RECAPTCHA_SECRET_KEY && process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY)
}

export async function verifyRecaptcha(token: string | null, expectedAction: string): Promise<RecaptchaVerdict> {
  const secret = process.env.RECAPTCHA_SECRET_KEY
  if (!secret) return { outcome: 'skipped' }

  if (!token) return { outcome: 'fail', reason: 'missing token' }

  let payload: {
    success?: boolean
    score?: number
    action?: string
    'error-codes'?: string[]
  }

  try {
    const response = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }),
    })
    payload = await response.json()
  } catch (err) {
    // Google being unreachable must not take the contact form down with it. The rate
    // limit and honeypot still apply, so failing open here is a bounded risk.
    console.error('reCAPTCHA verification unreachable:', err instanceof Error ? err.message : err)
    return { outcome: 'skipped' }
  }

  if (!payload.success) {
    return { outcome: 'fail', reason: (payload['error-codes'] ?? ['rejected']).join(', ') }
  }

  // Checking the action stops a token minted on some other page (or another site sharing
  // the key) from being replayed against this form.
  if (payload.action && payload.action !== expectedAction) {
    return { outcome: 'fail', reason: `action mismatch: ${payload.action}` }
  }

  if (typeof payload.score === 'number' && payload.score < MIN_SCORE) {
    return { outcome: 'fail', reason: `score ${payload.score}` }
  }

  return { outcome: 'pass' }
}
