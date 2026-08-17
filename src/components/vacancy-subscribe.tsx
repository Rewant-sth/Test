'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { BellRing, Check } from 'lucide-react'

import { subscribeToVacancyAlerts, type VacancyAlertState } from '@/app/actions/vacancy-alerts'
import {
  RECAPTCHA_ACTION,
  getRecaptchaToken,
  loadRecaptcha,
  recaptchaSiteKey,
} from '@/lib/recaptcha-client'
import { cardClass, primaryButton } from '@/lib/ui'

const INITIAL_STATE: VacancyAlertState = { status: 'idle' }

/**
 * Sign-up box for vacancy alerts. The submit path mirrors FooterContact exactly — same
 * two-stage busy state, same ref gate, same manual dispatch — because the reasons behind
 * each of those are properties of reCAPTCHA v3 and server actions, not of that one form.
 */
export function VacancySubscribe() {
  const [state, formAction, pending] = useActionState(subscribeToVacancyAlerts, INITIAL_STATE)
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const hasCaptcha = Boolean(recaptchaSiteKey())

  // `pending` only goes true once formAction is dispatched, which is after the reCAPTCHA
  // round trip below. `preparing` covers that gap so the button is not live during it.
  const [preparing, setPreparing] = useState(false)
  const busy = preparing || pending

  // A ref, not `busy`: two clicks in one frame both run handleSubmit before React
  // re-renders the disabled button, and only a ref updates synchronously.
  const submitting = useRef(false)

  useEffect(() => {
    submitting.current = false
  }, [state])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setPreparing(true)

    // Read the form before awaiting: currentTarget is nulled out once React returns.
    const formData = new FormData(event.currentTarget)
    const token = await getRecaptchaToken(RECAPTCHA_ACTION)
    if (token) formData.set('recaptcha_token', token)

    formAction(formData)
    setPreparing(false)
  }

  const justSent = state.status === 'sent' && state.sentAt !== dismissedAt

  if (justSent) {
    return (
      <div className={cardClass}>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Check className="size-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium text-zinc-950 dark:text-zinc-50">
              Check your inbox
            </p>
            {/* Worded to cover every outcome the action collapses into one: a new sign-up,
                a repeat of an unconfirmed one, and an address already on the list. */}
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              If that address is not already subscribed, a confirmation link is on its way. Alerts
              start once you click it.
            </p>
            <button
              type="button"
              onClick={() => setDismissedAt(state.sentAt ?? null)}
              className="self-start text-sm text-zinc-500 underline hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              Use a different address
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={cardClass}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <BellRing className="size-4" aria-hidden="true" />
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-base font-medium text-zinc-950 dark:text-zinc-50">
            Get vacancy alerts
          </span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            Emailed when the commission publishes a new notice.
          </span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        // The reCAPTCHA script is only worth fetching for someone who intends to sign up.
        onFocusCapture={() => void loadRecaptcha().catch(() => {})}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          aria-label="Your email address"
          placeholder="you@email.com"
          className="w-full rounded-lg border border-black/8 bg-white px-3.5 py-2.5 text-base sm:flex-1 dark:border-white/14.5 dark:bg-zinc-950"
        />
        {/* Honeypot. Hidden from people and from screen readers; bots fill it in anyway. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <button type="submit" disabled={busy} className={primaryButton('lg')}>
          {busy ? 'Signing up…' : 'Notify me'}
        </button>
      </form>

      {state.error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <p className="mt-3 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        Only new vacancy notices — no newsletters. Unsubscribe from any alert.
        {hasCaptcha && (
          <>
            {' '}
            Protected by reCAPTCHA — the Google{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-zinc-600 dark:hover:text-zinc-300"
            >
              Privacy Policy
            </a>{' '}
            and{' '}
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-zinc-600 dark:hover:text-zinc-300"
            >
              Terms of Service
            </a>{' '}
            apply.
          </>
        )}
      </p>
    </div>
  )
}
