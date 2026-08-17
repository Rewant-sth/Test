import { PremiumNotice } from '@/components/roadmap/premium-notice'
import { RoadmapLegend } from '@/components/roadmap/roadmap-legend'
import { RoadmapNodeCard } from '@/components/roadmap/node-card'
import type { ProgressState, RoadmapNode } from '@/lib/roadmaps'

/**
 * The layout of the path, and only that: stages down a dashed spine with topics branching
 * left and right. What a node looks like is RoadmapNodeCard's business, what the colours
 * mean is the legend's, and where the paid section starts is decided by the caller.
 *
 * The look is roadmap.sh's; the canvas is not. roadmap.sh hand-positions every node and asks
 * the reader to pan and zoom, which is a poor deal on the phone most of this audience
 * studies on. Ordinary flow layout gives the same picture, collapses to one readable column
 * below md, and leaves a screen reader walking an ordered list of stages with their topics
 * nested inside. `.roadmap-spine` and `.roadmap-branch` in globals.css draw the lines.
 */
export function RoadmapPath({
  stages,
  progress,
  canTrack,
  premium,
}: {
  stages: RoadmapNode[]
  /** node id → the reader's state, absent when they have not touched it. */
  progress: Map<string, ProgressState>
  canTrack: boolean
  /**
   * Present only when part of this roadmap is paid and the reader has not been granted it.
   * `fromPosition` is the stage position where the paid section starts.
   */
  premium?: {
    fromPosition: number
    price: number | null
    instructions: string | null
    roadmapTitle: string
  }
}) {
  if (stages.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-black/10 px-4 py-16 text-center text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
        This roadmap has no stages yet.
      </p>
    )
  }

  const firstLockedIndex = premium
    ? stages.findIndex((stage) => stage.position >= premium.fromPosition)
    : -1

  return (
    <div className="flex flex-col gap-6">
      <RoadmapLegend show={canTrack} />

      <ol className="roadmap-spine flex flex-col gap-8 md:gap-10">
        {stages.map((stage, index) => {
          const locked = firstLockedIndex !== -1 && index >= firstLockedIndex

          return (
            <li key={stage.id} className="flex flex-col gap-4 md:gap-6">
              {/* The notice sits once, on the first locked stage, rather than on every card
                  below it — repeating it down the page would read as nagging. */}
              {premium && index === firstLockedIndex && (
                <div className="md:mx-auto md:w-[min(30rem,100%)]">
                  <PremiumNotice
                    price={premium.price}
                    instructions={premium.instructions}
                    roadmapTitle={premium.roadmapTitle}
                    fromStart={index === 0}
                  />
                </div>
              )}

              {/* The stage sits on the spine itself, so it is centred and narrower than the
                  column — a full-width bar would bury the line it is meant to sit on. */}
              <div className="md:mx-auto md:w-[min(28rem,100%)]">
                <RoadmapNodeCard
                  node={stage}
                  index={index}
                  state={progress.get(stage.id)}
                  canTrack={canTrack}
                  locked={locked}
                  isStage
                />
              </div>

              {stage.children.length > 0 && (
                <ul className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-x-14 md:gap-y-5">
                  {stage.children.map((child, childIndex) => (
                    <li
                      key={child.id}
                      // Alternating sides is what makes it read as a path rather than a list.
                      className={`roadmap-branch ${
                        childIndex % 2 === 0
                          ? 'roadmap-branch--left md:col-start-1'
                          : 'roadmap-branch--right md:col-start-2'
                      }`}
                    >
                      <RoadmapNodeCard
                        node={child}
                        state={progress.get(child.id)}
                        canTrack={canTrack}
                        locked={locked}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
