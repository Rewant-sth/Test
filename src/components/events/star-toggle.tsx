'use client'

import { useFormStatus } from 'react-dom'
import { Star } from 'lucide-react'

/**
 * The star's own submit button, split out as a client component for one reason: it reads
 * useFormStatus and flips the moment it is pressed.
 *
 * Starring is a plain <form action={serverAction}>, which means the state on screen is
 * whatever the last server render said — and that render walks every registration on the
 * event. On a list of 174 that is a wait long enough to make somebody click twice. Flipping
 * on `pending` shows where the click is going immediately; the render that follows is still
 * the source of truth, so a rejected write corrects itself rather than lying.
 *
 * Kept as a submit button inside the real form rather than an onClick handler, so the
 * control still works before hydration and with JavaScript off.
 */
export function StarToggle({
  starred,
  labels = { on: 'Starred', off: 'Star this question' },
}: {
  starred: boolean
  labels?: { on: string; off: string }
}) {
  const { pending } = useFormStatus()
  const shown = pending ? !starred : starred

  return (
    <button
      type="submit"
      // aria-pressed rather than a label that changes: a screen reader gets the state of a
      // toggle, not two different buttons in the same place.
      aria-pressed={shown}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium transition-colors ${
        shown
          ? 'text-amber-700 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900/40'
          : 'text-zinc-500 hover:bg-black/5 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/8 dark:hover:text-zinc-50'
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${shown ? 'fill-current' : ''}`} aria-hidden="true" />
      {shown ? labels.on : labels.off}
    </button>
  )
}
