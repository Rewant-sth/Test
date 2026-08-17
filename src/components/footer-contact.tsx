'use client'

import { useActionState, useEffect, useRef, useState } from 'react'

import { sendContactMessage, type ContactState } from '@/app/actions/contact'
import {
  RECAPTCHA_ACTION,
  getRecaptchaToken,
  loadRecaptcha,
  recaptchaSiteKey,
} from '@/lib/recaptcha-client'
import { primaryButton } from '@/lib/ui'

const INITIAL_STATE: ContactState = { status: 'idle' }

function MailCharacter({ mood = 'idle', size = 36 }: { mood?: 'idle' | 'happy'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="4" y="12" width="40" height="30" rx="7" className="fill-accent" />
      <path
        d="M5 15 L24 31 L43 15"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="18" cy="29" r="1.8" fill="white" />
      <circle cx="30" cy="29" r="1.8" fill="white" />
      {mood === 'happy' ? (
        <path d="M17.5 34.5 Q24 40 30.5 34.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M18.5 35 Q24 38 29.5 35" stroke="white" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      )}
    </svg>
  )
}

export function FooterContact() {
  const [state, formAction, pending] = useActionState(sendContactMessage, INITIAL_STATE)
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const hasCaptcha = Boolean(recaptchaSiteKey())

  /**
   * `pending` only goes true once formAction is dispatched, and that happens after the
   * reCAPTCHA round trip below — fetching ~250KB from Google on the first submit, then
   * minting a token. For that whole second or two the button was still enabled, so every
   * extra click started another submission. `preparing` covers exactly that gap.
   */
  const [preparing, setPreparing] = useState(false)
  const busy = preparing || pending

  // The gate is a ref, not `busy`: two clicks in one frame both run handleSubmit before
  // React re-renders the disabled button, and only a ref is updated synchronously.
  const submitting = useRef(false)

  // Cleared when the action settles — every return path from sendContactMessage is a new
  // object, so this fires on failure as well as on success.
  useEffect(() => {
    submitting.current = false
  }, [state])

  /**
   * The token is minted at submit rather than on render because v3 tokens expire after two
   * minutes, so a slowly filled form would send a dead one.
   *
   * This dispatches formAction by hand from onSubmit instead of wrapping it in the
   * `action` prop. Wrapping fired the request but threw away what the action returned —
   * a rejected submission produced no error on screen at all. Dispatching directly is the
   * supported way to invoke a form action programmatically, and state/pending both track.
   */
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setPreparing(true)

    // Read the form before awaiting: currentTarget is nulled out once React returns.
    const formData = new FormData(event.currentTarget)
    // Resolves to null rather than throwing when reCAPTCHA is unreachable, so there is no
    // failure path here that would leave the form stuck as busy.
    const token = await getRecaptchaToken(RECAPTCHA_ACTION)
    if (token) formData.set('recaptcha_token', token)

    // Batched with the dispatch, so `pending` has taken over by the time this repaints and
    // the button never flickers back to enabled in between.
    formAction(formData)
    setPreparing(false)
  }

  const justSent = state.status === 'sent' && state.sentAt !== dismissedAt

  if (justSent) {
    return (
      <div className="flex max-w-sm items-start gap-3">
        <MailCharacter mood="happy" />
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-zinc-950 dark:text-zinc-50">Thanks for reaching out!</p>
          <button
            type="button"
            onClick={() => setDismissedAt(state.sentAt ?? null)}
            className="text-left text-sm text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            Send another
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <MailCharacter size={28} />
        <div className="flex flex-col leading-tight">
          <span className="text-base font-medium text-zinc-950 dark:text-zinc-50">Send a message</span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">Got feedback or a question?</span>
        </div>
      </div>
      <form
        onSubmit={handleSubmit}
        // The reCAPTCHA script is only worth fetching for someone who intends to write.
        onFocusCapture={() => void loadRecaptcha().catch(() => {})}
        className="flex flex-col gap-1.5"
      >
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          aria-label="Your email address"
          placeholder="you@email.com"
          className="rounded-lg border border-black/8 bg-white px-3.5 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950"
        />
        <textarea
          name="message"
          required
          rows={4}
          aria-label="Your message"
          placeholder="What's on your mind?"
          maxLength={1000}
          className="resize-none rounded-lg border border-black/8 bg-white px-3.5 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950"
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
        <button type="submit" disabled={busy} className={`self-start ${primaryButton('lg')}`}>
          {busy ? 'Sending…' : 'Send'}
        </button>
        {state.error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
        {/* Google allows the floating badge to be hidden only where this notice is shown. */}
        {hasCaptcha && (
          <p className="text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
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
          </p>
        )}
      </form>
    </div>
  )
}
