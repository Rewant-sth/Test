import { Star } from 'lucide-react'

/**
 * Read-only rating display. The stars are decorative — the value is also written out in
 * the accessible label, so a screen reader gets "4.5 out of 5" rather than five icons.
 */
export function StarRating({
  value,
  size = 'md',
  label,
}: {
  value: number
  size?: 'sm' | 'md'
  label?: string
}) {
  const starClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  const rounded = Math.round(value)

  return (
    <span
      className="inline-flex items-center gap-0.5 text-amber-500"
      role="img"
      aria-label={label ?? `${value.toFixed(1)} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={`${starClass} ${star <= rounded ? 'fill-current' : 'text-zinc-300 dark:text-zinc-700'}`}
        />
      ))}
    </span>
  )
}
