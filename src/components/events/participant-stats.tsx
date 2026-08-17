import type { ParticipantCounts } from '@/lib/participants'

/**
 * The numbers a desk actually asks for — how many are in, how many turned up, how many still
 * owe money.
 *
 * These used to be counted from the rows on the page. Once the list is paginated that answer
 * is wrong by construction: a page of fifty cannot count the other hundred and twenty-eight.
 * They now come from window aggregates computed by event_participants() over everything the
 * current filter matched, on the same scan that produced the page.
 */
export function ParticipantStats({
  counts,
  capacity,
  isPaidEvent,
}: {
  counts: ParticipantCounts
  /** Null while a filter is applied: "13 / 200" would compare a search to the venue. */
  capacity: number | null
  isPaidEvent: boolean
}) {
  const stats: { label: string; value: string; tone?: string }[] = [
    {
      label: 'Registered',
      value: capacity === null ? String(counts.total) : `${counts.total} / ${capacity}`,
    },
    { label: 'Attended', value: String(counts.attended) },
    { label: 'No show', value: String(counts.noShow) },
    ...(isPaidEvent
      ? [
          {
            label: 'Unpaid',
            value: String(counts.unpaid),
            tone: counts.unpaid > 0 ? 'text-red-600 dark:text-red-400' : undefined,
          },
        ]
      : []),
    ...(counts.mailPending > 0
      ? [
          {
            label: 'Mail pending',
            value: String(counts.mailPending),
            tone: 'text-amber-600 dark:text-amber-400',
          },
        ]
      : []),
  ]

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-xl border border-black/8 px-4 py-3 dark:border-white/14.5"
        >
          <dt className="text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {stat.label}
          </dt>
          <dd
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              stat.tone ?? 'text-zinc-950 dark:text-zinc-50'
            }`}
          >
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
