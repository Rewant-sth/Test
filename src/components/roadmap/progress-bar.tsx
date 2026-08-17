/**
 * How far through a roadmap somebody is.
 *
 * "Settled" rather than "done" on purpose: a node the reader deliberately skipped counts
 * towards the bar, because they have finished deciding about it. Leaving skipped nodes to
 * hold the bar below 100% forever would punish somebody for taking an option the roadmap
 * itself offers.
 */
export function RoadmapProgressBar({
  percent,
  settled,
  total,
  size = 'sm',
}: {
  percent: number
  settled: number
  total: number
  size?: 'sm' | 'md'
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className={`w-full overflow-hidden rounded-full bg-black/[.07] dark:bg-white/[.1] ${
          size === 'md' ? 'h-2.5' : 'h-1.5'
        }`}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${percent}% complete`}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {settled} of {total} · {percent}%
      </span>
    </div>
  )
}
