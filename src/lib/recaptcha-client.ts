'use client'

/**
 * Loads reCAPTCHA v3 on demand and mints a token.
 *
 * Deliberately not loaded on page load: the script is ~250KB of third-party JavaScript
 * plus a floating badge on every page, in exchange for protecting one footer form. It is
 * fetched the first time someone touches the form instead, and the token is minted at
 * submit because v3 tokens expire after two minutes.
 */

export { RECAPTCHA_ACTION } from './recaptcha'

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void
      execute: (siteKey: string, options: { action: string }) => Promise<string>
    }
  }
}

const SCRIPT_ID = 'recaptcha-v3'

export function recaptchaSiteKey(): string | null {
  return process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || null
}

let loader: Promise<void> | null = null

export function loadRecaptcha(): Promise<void> {
  const siteKey = recaptchaSiteKey()
  if (!siteKey) return Promise.resolve()
  if (loader) return loader

  loader = new Promise<void>((resolve, reject) => {
    if (document.getElementById(SCRIPT_ID)) {
      resolve()
      return
    }
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      // Let a later attempt retry rather than caching the failure forever.
      loader = null
      reject(new Error('Could not load reCAPTCHA'))
    }
    document.head.appendChild(script)
  })

  return loader
}

/**
 * Returns null when reCAPTCHA is not configured or cannot be reached. The server treats a
 * missing token as "not configured" only when it also has no secret, so a real outage
 * still leaves the honeypot and the rate limit in place.
 */
export async function getRecaptchaToken(action: string): Promise<string | null> {
  const siteKey = recaptchaSiteKey()
  if (!siteKey) return null

  try {
    await loadRecaptcha()
    const grecaptcha = window.grecaptcha
    if (!grecaptcha) return null

    await new Promise<void>((resolve) => grecaptcha.ready(resolve))
    return await grecaptcha.execute(siteKey, { action })
  } catch {
    return null
  }
}
