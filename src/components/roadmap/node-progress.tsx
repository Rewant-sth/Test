'use client'

import { useCallback, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { PROGRESS_APPEARANCE } from '@/components/roadmap/appearance'
import { saveNodeProgress } from '@/lib/roadmap-progress-store'
import { PROGRESS_ORDER, PROGRESS_STATES, type ProgressState } from '@/lib/roadmaps'

/**
 * The three-state control on a roadmap node.
 *
 * It owns the toggle and its optimistic state, and nothing else — where the row is stored is
 * `saveNodeProgress()`'s business. The buttons come from the shared descriptors, so this
 * component never needs editing when a state is added or relabelled.
 *
 * Icon-only, because the node is a sticker and three labelled buttons would be taller than
 * the title they belong to. The name lives in aria-label and title, so a screen reader and a
 * hover both get it, and the pressed state is what shows it at a glance.
 *
 * Pressing the state a node already holds clears it, which is how a reader takes back a
 * "skipped" without a fourth button for it.
 */
export function NodeProgress({
  nodeId,
  initialState,
  canTrack,
}: {
  nodeId: string
  initialState: ProgressState | null
  /** False for signed-out visitors — RLS would reject the write anyway. */
  canTrack: boolean
}) {
  const router = useRouter()
  const [state, setState] = useState<ProgressState | null>(initialState)
  const [pending, setPending] = useState(false)
  const [, startTransition] = useTransition()

  const choose = useCallback(
    async (next: ProgressState) => {
      if (!canTrack || pending) return

      const target = state === next ? null : next
      const previous = state
      setState(target)
      setPending(true)

      const saved = await saveNodeProgress({ nodeId, state: target })

      if (saved) {
        // The bar at the top of the page is server-rendered, so it only moves on a refresh.
        startTransition(() => router.refresh())
      } else {
        setState(previous)
      }
      setPending(false)
    },
    [canTrack, nodeId, pending, router, state]
  )

  if (!canTrack) return null

  return (
    <div
      className="-mb-1 flex gap-1 border-t border-current/15 pt-2"
      role="group"
      aria-label="Your progress on this topic"
    >
      {PROGRESS_ORDER.map((value) => {
        const { label } = PROGRESS_STATES[value]
        const Icon = PROGRESS_APPEARANCE[value].icon
        const active = state === value

        return (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            aria-pressed={active}
            aria-label={label}
            title={active ? `${label} — press again to clear` : label}
            disabled={pending}
            // Colour comes from the node's own fill, so the control reads as part of the
            // sticker rather than three chips sitting on top of one.
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors disabled:opacity-50 ${
              active
                ? 'border-current/40 bg-current/15'
                : 'border-transparent opacity-45 hover:border-current/25 hover:opacity-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}
