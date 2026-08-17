import { EyeOff, MessageSquareQuote } from 'lucide-react'

import { FeedbackForm } from '@/components/events/feedback-form'
import { StarRating } from '@/components/events/star-rating'
import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { getAverageRating } from '@/lib/events'

import { deleteEventFeedback } from '@/app/events/actions'

export type EventReview = {
  id: string
  rating: number
  comment: string | null
  created_at: string
  is_hidden: boolean
  user_id: string
  author: { display_name: string | null; avatar_url: string | null } | null
}

const reviewDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function FeedbackSection({
  eventId,
  slug,
  reviews,
  totals,
  viewerId,
  canReview,
  reviewClosedReason,
}: {
  eventId: string
  slug: string
  reviews: EventReview[]
  totals: { feedback_count: number; rating_sum: number }
  viewerId: string | null
  /** True once the viewer has attended and the event is over — mirrors can_review_event(). */
  canReview: boolean
  /** Shown in place of the form when the viewer cannot review; null hides the note. */
  reviewClosedReason: string | null
}) {
  const average = getAverageRating(totals)
  const ownReview = viewerId ? (reviews.find((r) => r.user_id === viewerId) ?? null) : null

  return (
    // The id is the target of the review-request email's link, which drops the reader on
    // the form rather than the top of the page. scroll-mt keeps the heading clear of the
    // viewport edge when the browser jumps here.
    <section id="feedback" className="flex scroll-mt-6 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          Feedback from attendees
        </h2>
        {average !== null && (
          <div className="flex items-center gap-2">
            <StarRating
              value={average}
              label={`Average rating ${average.toFixed(1)} out of 5 from ${totals.feedback_count} reviews`}
            />
            <span className="text-base font-medium text-zinc-950 dark:text-zinc-50">
              {average.toFixed(1)}
            </span>
            <span className="text-base text-zinc-500 dark:text-zinc-400">
              ({totals.feedback_count})
            </span>
          </div>
        )}
      </div>

      {canReview ? (
        <FeedbackForm
          eventId={eventId}
          slug={slug}
          existing={ownReview ? { rating: ownReview.rating, comment: ownReview.comment } : null}
        />
      ) : (
        reviewClosedReason && (
          <p className="text-base text-zinc-500 dark:text-zinc-400">{reviewClosedReason}</p>
        )
      )}

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-black/8 py-10 text-center dark:border-white/14.5">
          <MessageSquareQuote className="h-7 w-7 text-zinc-300 dark:text-zinc-600" />
          <p className="text-base text-zinc-500 dark:text-zinc-400">No reviews yet.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {reviews.map((review) => {
            const name = review.author?.display_name ?? 'Participant'
            const isOwn = review.user_id === viewerId
            return (
              <li
                key={review.id}
                className="flex gap-3 rounded-xl border border-black/8 p-4 dark:border-white/14.5"
              >
                {review.author?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small avatar from an external identity provider, not worth an images.remotePatterns entry
                  <img
                    src={review.author.avatar_url}
                    alt=""
                    loading="lazy"
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {name.charAt(0).toUpperCase()}
                  </span>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-zinc-950 dark:text-zinc-50">{name}</span>
                    <StarRating value={review.rating} size="sm" />
                    <span className="text-sm text-zinc-400">
                      {reviewDateFormatter.format(new Date(review.created_at))}
                    </span>
                    {/* Only ever rendered for the review's own author or an admin — RLS
                        keeps hidden rows out of everybody else's result set. */}
                    {review.is_hidden && (
                      <span className="flex items-center gap-1 rounded-full bg-zinc-200 px-2 py-0.5 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <EyeOff className="h-3 w-3" />
                        Hidden by a moderator
                      </span>
                    )}
                  </div>

                  {review.comment && (
                    <p className="break-words whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                      {review.comment}
                    </p>
                  )}

                  {isOwn && (
                    <form action={deleteEventFeedback} className="pt-1">
                      <input type="hidden" name="event_id" value={eventId} />
                      <input type="hidden" name="slug" value={slug} />
                      <ConfirmDeleteButton confirmMessage="Delete your review?">
                        Delete my review
                      </ConfirmDeleteButton>
                    </form>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
