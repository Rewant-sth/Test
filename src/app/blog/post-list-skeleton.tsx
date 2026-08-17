import { cardClass } from '@/lib/ui'

/** Stands in for the post list while it streams; mirrors the card's row layout. */
export function PostListSkeleton({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${cardClass} flex animate-pulse flex-col gap-4 sm:flex-row`}>
          <div className="aspect-video w-full shrink-0 rounded-lg bg-black/[.06] sm:w-48 dark:bg-white/[.08]" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="h-6 w-3/4 rounded bg-black/[.06] dark:bg-white/[.08]" />
            <div className="h-4 w-full rounded bg-black/[.06] dark:bg-white/[.08]" />
            <div className="h-4 w-1/3 rounded bg-black/[.06] dark:bg-white/[.08]" />
          </div>
        </div>
      ))}
    </div>
  )
}
