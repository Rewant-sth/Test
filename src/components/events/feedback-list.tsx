import { Eye, EyeOff } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { StarRating } from '@/components/events/star-rating'

import { deleteFeedback, setFeedbackVisibility } from '@/app/admin/events/actions'

/**
 * Reviews left after an event. Same `manage` split as ParticipantList: the read-only
 * console shows a hidden review as hidden and offers nothing to do about it.
 */

export type FeedbackRow = {
  id: string
  rating: number
  comment: string | null
  is_hidden: boolean
  created_at: string
  author: { display_name: string | null } | null
}

const rowDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function FeedbackList({
  reviews,
  eventId,
  slug,
  manage = false,
}: {
  reviews: FeedbackRow[]
  eventId: string
  slug: string
  manage?: boolean
}) {
  if (reviews.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
        No reviews yet.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {reviews.map((review) => (
        <li
          key={review.id}
          className={`flex flex-col gap-2 rounded-xl border p-4 text-sm ${
            review.is_hidden
              ? 'border-black/8 bg-zinc-50 opacity-70 dark:border-white/14.5 dark:bg-zinc-900'
              : 'border-black/8 dark:border-white/14.5'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-zinc-950 dark:text-zinc-50">
              {review.author?.display_name ?? 'Participant'}
            </span>
            <StarRating value={review.rating} size="sm" />
            <span className="text-zinc-400">
              {rowDateFormatter.format(new Date(review.created_at))}
            </span>
            {review.is_hidden && <span className="text-zinc-400">· hidden</span>}
          </div>

          {review.comment && (
            <p className="whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{review.comment}</p>
          )}

          {manage && (
            <div className="flex flex-wrap items-center gap-3">
              <form action={setFeedbackVisibility}>
                <input type="hidden" name="id" value={review.id} />
                <input type="hidden" name="event_id" value={eventId} />
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="next_hidden" value={String(!review.is_hidden)} />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                >
                  {review.is_hidden ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Unhide
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide
                    </>
                  )}
                </button>
              </form>
              <form action={deleteFeedback}>
                <input type="hidden" name="id" value={review.id} />
                <input type="hidden" name="event_id" value={eventId} />
                <input type="hidden" name="slug" value={slug} />
                <ConfirmDeleteButton confirmMessage="Delete this review permanently?">
                  Delete
                </ConfirmDeleteButton>
              </form>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
