import { PROGRESS_APPEARANCE } from '@/components/roadmap/appearance'
import { PROGRESS_ORDER, PROGRESS_STATES } from '@/lib/roadmaps'

/**
 * What the colours mean. Built from the shared descriptors rather than a hand-written list,
 * so a state added to the domain shows up here without anybody remembering to come and add
 * it — which is exactly the kind of omission a legend never gets caught for.
 *
 * Shown only to readers who can actually mark progress; to everybody else it is a key to a
 * code they will never see used.
 */
export function RoadmapLegend({ show }: { show: boolean }) {
  if (!show) return null

  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
      {PROGRESS_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <Swatch className={PROGRESS_APPEARANCE[state].swatch} />
          {PROGRESS_STATES[state].label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <Swatch className="border-dashed" />
        Optional
      </li>
    </ul>
  )
}

function Swatch({ className }: { className: string }) {
  return (
    <span
      className={`h-3 w-3 rounded-sm border-2 border-zinc-900 dark:border-zinc-600 ${className}`}
      aria-hidden="true"
    />
  )
}
