/**
 * The roadmap domain: what a path is made of, how it is shaped, and how far through it
 * somebody is. Pure functions and plain data — no I/O, no React, no Tailwind. Rendering
 * concerns live in `src/components/roadmap/appearance.ts`, keyed by the same enums, so a
 * new node kind or progress state is described once here and styled once there rather than
 * being spelled out in every component that happens to switch on it.
 */

import type { Enums } from '@/lib/supabase/database.types'

export type RoadmapNodeKind = Enums<'roadmap_node_kind'>
export type ProgressState = Enums<'roadmap_progress_state'>

export type RoadmapResource = {
  id: string
  node_id: string
  label: string | null
  url: string | null
  position: number
  material: { id: string; title: string; material_type: string; status: string } | null
  blog_post: { id: string; title: string; slug: string; published_at: string | null } | null
}

export type RoadmapNodeRow = {
  id: string
  parent_id: string | null
  title: string
  description: string | null
  kind: RoadmapNodeKind
  position: number
}

/** A node as the query returns it: its own columns plus its resources, nested. */
export type RoadmapNodeWithResources = RoadmapNodeRow & { resources: RoadmapResource[] }

export type RoadmapNode = RoadmapNodeRow & {
  resources: RoadmapResource[]
  children: RoadmapNode[]
}

/**
 * Everything the domain knows about a progress state, in one place.
 *
 * `settles` is the part worth naming: it decides what counts towards completion, and it is
 * why skipped is not a second-class done. Somebody who has decided an optional topic is not
 * for them has finished deciding about it, and holding their bar below 100% forever would
 * punish them for taking an option the roadmap itself offers.
 *
 * Adding a state — "revisit", say — means adding a row here and a row in appearance.ts.
 * Before this existed the three states were spelled out separately in the summariser, the
 * control, the node fill and the legend, and a fourth would have meant finding all four.
 */
export const PROGRESS_STATES = {
  learning: { label: 'Learning', settles: false },
  done: { label: 'Done', settles: true },
  skipped: { label: 'Skipped', settles: true },
} as const satisfies Record<ProgressState, { label: string; settles: boolean }>

/** Display order for controls and legends — not the enum's declaration order. */
export const PROGRESS_ORDER: readonly ProgressState[] = ['learning', 'done', 'skipped']

export const NODE_KINDS = {
  stage: { label: 'Stage', optional: false },
  topic: { label: 'Topic', optional: false },
  optional: { label: 'Optional', optional: true },
} as const satisfies Record<RoadmapNodeKind, { label: string; optional: boolean }>

export function isOptional(kind: RoadmapNodeKind): boolean {
  return NODE_KINDS[kind].optional
}

/**
 * Rows to stages-with-children. A node whose parent_id is null is a stage on the spine;
 * everything else hangs off the stage it names. Resources arrive nested on each node, so
 * there is no second list to match up here.
 *
 * Orphans — a child whose parent is missing from this roadmap — are promoted to the spine
 * rather than dropped. Losing a topic silently because of a bad parent reference is worse
 * than showing it in the wrong place, where somebody will notice and fix it.
 */
export function buildRoadmapTree(nodes: RoadmapNodeWithResources[]): RoadmapNode[] {
  const wrapped = new Map<string, RoadmapNode>()
  for (const node of nodes) {
    wrapped.set(node.id, { ...node, resources: node.resources ?? [], children: [] })
  }

  const spine: RoadmapNode[] = []
  for (const node of wrapped.values()) {
    const parent = node.parent_id ? wrapped.get(node.parent_id) : undefined
    if (parent) {
      parent.children.push(node)
    } else {
      spine.push(node)
    }
  }

  const byPosition = (a: RoadmapNode, b: RoadmapNode) =>
    a.position - b.position || a.title.localeCompare(b.title)

  spine.sort(byPosition)
  for (const stage of spine) stage.children.sort(byPosition)

  return spine
}

export type RoadmapCompletion = {
  total: number
  counts: Record<ProgressState, number>
  /** Rounded percentage of nodes whose state settles them. */
  percent: number
}

export function summariseProgress(
  totalNodes: number,
  states: Iterable<ProgressState>
): RoadmapCompletion {
  const counts: Record<ProgressState, number> = { learning: 0, done: 0, skipped: 0 }
  let settled = 0

  for (const state of states) {
    counts[state] += 1
    // Read off the descriptor rather than testing for particular states, so this keeps
    // working when a new one is added.
    if (PROGRESS_STATES[state].settles) settled += 1
  }

  return {
    total: totalNodes,
    counts,
    percent: totalNodes === 0 ? 0 : Math.round((settled / totalNodes) * 100),
  }
}

/** Nodes counted towards completion — what the bar and the "x of y" label report. */
export function settledCount(completion: RoadmapCompletion): number {
  return PROGRESS_ORDER.filter((state) => PROGRESS_STATES[state].settles).reduce(
    (total, state) => total + completion.counts[state],
    0
  )
}
