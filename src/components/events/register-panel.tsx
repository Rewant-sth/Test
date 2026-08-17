'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'
import { CalendarCheck, CircleAlert, Mail, MapPin, PartyPopper, Users } from 'lucide-react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, primaryButton, secondaryButtonClass } from '@/lib/ui'

import { registerForEvent, type EventActionState } from '@/app/events/actions'

export type RegisterPanelProps = {
  eventId: string
  slug: string
  isSignedIn: boolean
  /** Prefill from the profile — most people register under their own name. */
  defaultName: string
  registration: { fullName: string; isPaid: boolean } | null
  /** Null when registration is open; otherwise why it is not. */
  closedReason: string | null
  seatsLeft: number | null
  priceLabel: string
  paymentInstructions: string | null
  /** Everything the "how to join" dialog needs to answer "so what now?". */
  eventTitle: string
  whenLabel: string
  whereLabel: string
  isOnline: boolean
  /** Where the confirmation was sent, so the dialog can name the inbox to look in. */
  viewerEmail: string | null
}

export function RegisterPanel({
  eventId,
  slug,
  isSignedIn,
  defaultName,
  registration,
  closedReason,
  seatsLeft,
  priceLabel,
  paymentInstructions,
  eventTitle,
  whenLabel,
  whereLabel,
  isOnline,
  viewerEmail,
}: RegisterPanelProps) {
  const [state, formAction] = useActionState<EventActionState, FormData>(registerForEvent, null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [dismissed, setDismissed] = useState(false)
  const justRegistered = state !== null && 'success' in state

  // showModal() rather than an `open` attribute or a hand-rolled overlay: it puts the
  // dialog in the top layer, traps focus, and closes on Escape — all of which a div would
  // have to reimplement, usually incompletely.
  //
  // No dependency array, guarded on `dialog.open` and `dismissed` instead. A successful
  // registration revalidates the page, which swaps this component's other child from the
  // form to the registered panel; if React ever tears the dialog down with it, the reopen
  // has to happen on the next render rather than never. `dismissed` is what stops that
  // same check from reopening a dialog the visitor has closed.
  useEffect(() => {
    const dialog = dialogRef.current
    if (justRegistered && !dismissed && dialog && !dialog.open) {
      dialog.showModal()
    }
  })

  const joinDialog = (
    <dialog
      ref={dialogRef}
      onClose={() => setDismissed(true)}
      aria-labelledby="register-success-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-black/8 bg-white p-0 text-left backdrop:bg-black/50 dark:border-white/14.5 dark:bg-zinc-900"
    >
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
            <PartyPopper className="h-5 w-5" />
          </span>
          <div>
            <h2
              id="register-success-title"
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              You&apos;re registered
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{eventTitle}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950/60">
          <p className="text-sm font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            How to join
          </p>

          <p className="flex items-start gap-2.5 text-base text-zinc-800 dark:text-zinc-200">
            <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            {whenLabel}
          </p>

          {isOnline ? (
            <p className="flex items-start gap-2.5 text-base text-zinc-800 dark:text-zinc-200">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                This one is online. The joining link is in the confirmation email
                {viewerEmail ? ` we just sent to ${viewerEmail}` : ' we just sent you'} — it
                is not published on this page, so keep that email.
              </span>
            </p>
          ) : (
            <p className="flex items-start gap-2.5 text-base text-zinc-800 dark:text-zinc-200">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                Come to {whereLabel}. The full details are in the confirmation email
                {viewerEmail ? ` we just sent to ${viewerEmail}` : ' we just sent you'}.
              </span>
            </p>
          )}

          {paymentInstructions && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-base whitespace-pre-wrap text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {paymentInstructions}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {/* method="dialog" closes the dialog with no JS and no listener to leak. */}
          <form method="dialog">
            <button type="submit" className={secondaryButtonClass}>
              Got it
            </button>
          </form>
        </div>
      </div>
    </dialog>
  )

  if (registration) {
    return (
      <>
        {joinDialog}
      <div className="flex flex-col gap-3 rounded-xl border border-accent/30 bg-accent/[0.06] p-5">
        <p className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
          <CalendarCheck className="h-5 w-5 text-accent" />
          You&apos;re registered as {registration.fullName}
        </p>
        {paymentInstructions && !registration.isPaid && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-base text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            <p className="font-medium">Payment pending — {priceLabel}</p>
            <p className="mt-1 whitespace-pre-wrap">{paymentInstructions}</p>
          </div>
        )}
        {registration.isPaid && (
          <p className="text-base text-emerald-700 dark:text-emerald-400">Payment confirmed.</p>
        )}
        </div>
      </>
    )
  }

  if (closedReason) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-black/8 bg-zinc-50 p-5 text-base text-zinc-600 dark:border-white/14.5 dark:bg-zinc-900 dark:text-zinc-400">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        {closedReason}
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-black/8 p-5 dark:border-white/14.5">
        <p className="text-base text-zinc-600 dark:text-zinc-400">
          Sign in with Google to reserve your spot.
        </p>
        <Link href="/login" className={`${primaryButton('2xl')} w-full text-center font-semibold`}>
          Sign in to register
        </Link>
      </div>
    )
  }

  return (
    <>
      {joinDialog}
      <form
        action={formAction}
        className="flex flex-col gap-4 rounded-xl border border-black/8 p-5 dark:border-white/14.5"
      >
      <input type="hidden" name="event_id" value={eventId} />
      <input type="hidden" name="slug" value={slug} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">Register</h2>
        <span className="text-base font-medium text-accent">{priceLabel}</span>
      </div>

      {seatsLeft !== null && (
        <p className="flex items-center gap-1.5 text-base text-zinc-500 dark:text-zinc-400">
          <Users className="h-4 w-4" />
          {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} left
        </p>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="full_name" className={labelClass}>
          Full name
        </label>
        <input
          id="full_name"
          name="full_name"
          required
          maxLength={120}
          defaultValue={defaultName}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="phone" className={labelClass}>
          Phone <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <input id="phone" name="phone" type="tel" maxLength={30} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="college" className={labelClass}>
          College or institution{' '}
          <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <input
          id="college"
          name="college"
          maxLength={160}
          placeholder="e.g. Tribhuvan University"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className={labelClass}>
          Anything we should know, or a question for the speaker?{' '}
          <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          maxLength={500}
          placeholder="Ask the speaker something and we'll pass it on."
          className={inputClass}
        />
      </div>

      {paymentInstructions && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-base text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p className="whitespace-pre-wrap">{paymentInstructions}</p>
        </div>
      )}

      <SubmitButton
        pendingText="Registering…"
        className={`${primaryButton('2xl')} animate-cta-pulse w-full font-semibold`}
      >
        Reserve my spot
      </SubmitButton>

      {state && 'error' in state && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state && 'success' in state && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {state.success}
        </p>
      )}
      </form>
    </>
  )
}
