'use client'

import { useActionState, useState } from 'react'
import { Star } from 'lucide-react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass } from '@/lib/ui'

import { submitEventFeedback, type EventActionState } from '@/app/events/actions'

const RATING_LABELS = ['Poor', 'Fair', 'Good', 'Great', 'Excellent']

export function FeedbackForm({
  eventId,
  slug,
  existing,
}: {
  eventId: string
  slug: string
  existing: { rating: number; comment: string | null } | null
}) {
  const [state, formAction] = useActionState<EventActionState, FormData>(submitEventFeedback, null)
  const [rating, setRating] = useState(existing?.rating ?? 0)
  // Separate from `rating` so hovering previews a value without committing it.
  const [hovered, setHovered] = useState(0)
  const shown = hovered || rating

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border border-black/8 p-5 dark:border-white/14.5"
    >
      <input type="hidden" name="event_id" value={eventId} />
      <input type="hidden" name="slug" value={slug} />

      <h3 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">
        {existing ? 'Update your review' : 'How was it?'}
      </h3>

      {/* A radio group rather than buttons: keyboard users get arrow-key selection and the
          value posts with the form without any JS. */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClass}>Your rating</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              onMouseEnter={() => setHovered(value)}
              title={RATING_LABELS[value - 1]}
              className="cursor-pointer rounded p-0.5 focus-within:ring-2 focus-within:ring-accent"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                required
                checked={rating === value}
                onChange={() => setRating(value)}
                className="sr-only"
              />
              <span className="sr-only">
                {value} {value === 1 ? 'star' : 'stars'} — {RATING_LABELS[value - 1]}
              </span>
              <Star
                aria-hidden="true"
                className={`h-7 w-7 transition-colors ${
                  value <= shown
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-zinc-300 dark:text-zinc-700'
                }`}
              />
            </label>
          ))}
          {shown > 0 && (
            <span className="ml-2 text-base text-zinc-500 dark:text-zinc-400">
              {RATING_LABELS[shown - 1]}
            </span>
          )}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="comment" className={labelClass}>
          Comment <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <textarea
          id="comment"
          name="comment"
          rows={3}
          maxLength={2000}
          defaultValue={existing?.comment ?? ''}
          placeholder="What worked, what could be better?"
          className={inputClass}
        />
      </div>

      <div>
        <SubmitButton pendingText="Sending…">
          {existing ? 'Update review' : 'Post review'}
        </SubmitButton>
      </div>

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
  )
}
