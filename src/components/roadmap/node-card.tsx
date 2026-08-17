import { Lock } from 'lucide-react'

import { PROGRESS_APPEARANCE, UNTOUCHED_APPEARANCE } from '@/components/roadmap/appearance'
import { NodeDetails } from '@/components/roadmap/node-details'
import { NodeProgress } from '@/components/roadmap/node-progress'
import { ResourceLink } from '@/components/roadmap/resource-link'
import { isOptional, type ProgressState, type RoadmapNode } from '@/lib/roadmaps'

/**
 * One node on the path, as a sticker: flat fill, hard border, solid offset shadow.
 *
 * It renders a node and decides nothing about the path around it — where it sits, whether
 * it branches left or right, and whether it is locked are all settled by the caller. The
 * fills come from the shared appearance table rather than from conditionals here, so a new
 * progress state changes no code in this file.
 */
export function RoadmapNodeCard({
  node,
  state,
  canTrack,
  index,
  locked = false,
  isStage = false,
}: {
  node: RoadmapNode
  state?: ProgressState
  canTrack: boolean
  /** Only stages are numbered, and only on the spine. */
  index?: number
  /** In the paid section, and this reader has not been granted access. */
  locked?: boolean
  isStage?: boolean
}) {
  const optional = isOptional(node.kind)
  const appearance = state ? PROGRESS_APPEARANCE[state] : null
  const fill =
    appearance?.node ?? (isStage ? UNTOUCHED_APPEARANCE.stage : UNTOUCHED_APPEARANCE.topic)

  const linkCount = node.resources.length
  // A drawer for a node with nothing in it would be a button that opens an empty panel.
  const hasDetail = linkCount > 0 || (node.description?.length ?? 0) > 90
  const detailLabel =
    linkCount > 0 ? `${linkCount} ${linkCount === 1 ? 'resource' : 'resources'}` : 'Details'

  return (
    <div
      className={`roadmap-node ${isStage ? '' : 'roadmap-node--flat'} flex flex-col gap-2 rounded-lg px-4 py-3 ${fill} ${
        optional ? 'border-dashed' : ''
      }`}
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {isStage && index !== undefined && (
          <span className="text-sm font-bold opacity-60">{index + 1}</span>
        )}
        <h3
          className={`font-semibold ${isStage ? 'text-base' : 'text-sm'} ${
            appearance?.strike ? 'line-through' : ''
          }`}
        >
          {node.title}
        </h3>
        {optional && <Badge>Optional</Badge>}
        {locked && (
          <Badge>
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            Paid
          </Badge>
        )}
      </div>

      {/* Clamped, not hidden: two lines tell the reader what the node is about and keep the
          card sticker-sized. The rest lives in the drawer — and stays in the HTML either
          way, so it is still indexable and still readable if the dialog never opens. */}
      {node.description && <p className="line-clamp-2 text-sm opacity-80">{node.description}</p>}

      {locked ? (
        // Nothing else for a locked node: its resources never left the database — RLS
        // withheld them — and offering to mark progress on something you cannot read would
        // be a strange thing to do.
        <p className="text-xs opacity-60">Notes and resources need access.</p>
      ) : (
        <>
          {hasDetail && (
            <NodeDetails title={node.title} optional={optional} summaryLabel={detailLabel}>
              <div className="flex flex-col gap-5">
                {node.description && (
                  <DrawerSection heading="What to do">
                    <p className="whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                      {node.description}
                    </p>
                  </DrawerSection>
                )}

                {linkCount > 0 && (
                  <DrawerSection heading="Resources">
                    <ul className="flex flex-col gap-2 text-zinc-700 dark:text-zinc-300">
                      {node.resources.map((resource) => (
                        <li key={resource.id}>
                          <ResourceLink resource={resource} />
                        </li>
                      ))}
                    </ul>
                  </DrawerSection>
                )}
              </div>
            </NodeDetails>
          )}

          <NodeProgress nodeId={node.id} initialState={state ?? null} canTrack={canTrack} />
        </>
      )}
    </div>
  )
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-current/30 px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase opacity-70">
      {children}
    </span>
  )
}

function DrawerSection({
  heading,
  children,
}: {
  heading: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
        {heading}
      </h3>
      {children}
    </section>
  )
}
