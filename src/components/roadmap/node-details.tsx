'use client'

import { useRef } from 'react'
import { PanelRight, X } from 'lucide-react'

/**
 * The button on a node, and the right-hand drawer it opens.
 *
 * A node has to stay the size of a sticker for the path to read as a path — but a topic
 * worth studying usually carries a paragraph of guidance and several links, which would
 * make the card taller than the stage above it. So the card keeps the title and the
 * progress control, and everything else moves in here.
 *
 * The body is passed in as children, server-rendered: resource links are internal <Link>s
 * and published-state checks that belong on the server, and there is no reason to ship any
 * of that logic to the browser just because a dialog wraps it.
 */
export function NodeDetails({
  title,
  optional,
  summaryLabel,
  children,
}: {
  title: string
  optional: boolean
  /** What the button says — usually the resource count, so the node hints at its contents. */
  summaryLabel: string
  children: React.ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex items-center gap-1.5 self-start rounded-md border border-current/25 px-2 py-1 text-xs font-medium opacity-70 transition-opacity hover:opacity-100"
      >
        <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
        {summaryLabel}
        <span className="sr-only"> for {title}</span>
      </button>

      <dialog
        ref={dialogRef}
        className="roadmap-drawer"
        // Clicking the backdrop closes it. The check is on the target being the dialog
        // itself: clicks inside the panel land on a child, so they never match.
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close()
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-black/8 px-5 py-4 dark:border-white/14.5">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">{title}</h2>
              {optional && (
                <span className="mt-1 inline-block rounded-full border border-black/15 px-2 py-0.5 text-[10px] font-medium tracking-wide text-zinc-500 uppercase dark:border-white/20 dark:text-zinc-400">
                  Optional
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close"
              className="-mt-1 shrink-0 rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-black/5 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/8 dark:hover:text-zinc-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </div>
      </dialog>
    </>
  )
}
