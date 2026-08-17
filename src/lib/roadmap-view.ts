import type { SupabaseClient } from '@supabase/supabase-js'

import type { CurrentProfile } from '@/lib/auth'
import { CONTENT_FIELDS, getPublicRoadmap, getRoadmapContent } from '@/lib/queries/roadmaps'
import {
  buildRoadmapTree,
  summariseProgress,
  type ProgressState,
  type RoadmapCompletion,
  type RoadmapNode,
  type RoadmapNodeWithResources,
} from '@/lib/roadmaps'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Everything the roadmap page needs, assembled in one place.
 *
 * The page used to do this inline, which meant a component that was equally responsible for
 * choosing a Supabase client, deciding entitlement, and laying out headings. Pulling it out
 * leaves the page rendering a view model and leaves this testable on its own — and when the
 * next feature needs the same data (an app, an export, a second layout), it asks here rather
 * than copying the sequence.
 */

const ROADMAP_FIELDS =
  'id, slug, title, summary, description, status, node_count, price, paid_from_position, payment_instructions, exam_category:exam_categories(name, slug)'

type Client = SupabaseClient<Database>

export type RoadmapView = {
  roadmap: NonNullable<Awaited<ReturnType<typeof getPublicRoadmap>>>
  stages: RoadmapNode[]
  progress: Map<string, ProgressState>
  completion: RoadmapCompletion
  /** The paid section is locked for this reader. Absent when there is nothing to unlock. */
  premium?: { fromPosition: number; price: number | null; instructions: string | null }
  /** An admin is seeing paid content unlocked because of who they are, not what they bought. */
  adminPreview: boolean
}

export async function loadRoadmapView(
  supabase: Client,
  slug: string,
  profile: CurrentProfile | null
): Promise<RoadmapView | null> {
  // A draft never enters the shared cache, so an admin previewing one falls through to the
  // session client where RLS decides. Covers both "no such roadmap" and "not published yet".
  const roadmap =
    (await getPublicRoadmap(slug)) ??
    (await supabase.from('roadmaps').select(ROADMAP_FIELDS).eq('slug', slug).maybeSingle()).data

  if (!roadmap) return null

  const isPaid = roadmap.paid_from_position !== null

  /**
   * Which client reads the content.
   *
   * The shared cache is filled by the anon client, so it holds the free-tier view of a
   * published roadmap — right for anonymous readers and for signed-in ones with no access,
   * and much cheaper than asking Postgres again. It is wrong for exactly two people: an
   * admin previewing a draft, and a reader who holds the paid section. For those, one query
   * through their own session answers either way, because RLS decides what comes back.
   */
  const needsSessionRead = Boolean(profile) && (isPaid || roadmap.status === 'draft')

  // All three depend only on the roadmap id, so they go out together. They used to run one
  // after another, and every wait was a network round trip to Postgres — which costs far
  // more than any of these queries do.
  const [content, accessResult, progressResult] = await Promise.all([
    needsSessionRead
      ? readContent(supabase, roadmap.id)
      : getRoadmapContent(roadmap.id, slug),
    // Admins count, so previewing a paid roadmap never means granting it to yourself.
    isPaid && profile
      ? supabase.rpc('has_roadmap_access', { p_roadmap_id: roadmap.id })
      : Promise.resolve({ data: !isPaid }),
    profile
      ? supabase.from('roadmap_progress').select('node_id, state').eq('roadmap_id', roadmap.id)
      : Promise.resolve({ data: null }),
  ])

  const unlocked = accessResult.data === true

  const progress = new Map<string, ProgressState>()
  for (const row of progressResult.data ?? []) {
    progress.set(row.node_id, row.state)
  }

  return {
    roadmap,
    stages: buildRoadmapTree(content),
    progress,
    completion: summariseProgress(roadmap.node_count, progress.values()),
    premium:
      isPaid && !unlocked
        ? {
            fromPosition: roadmap.paid_from_position!,
            price: roadmap.price,
            instructions: roadmap.payment_instructions,
          }
        : undefined,
    adminPreview: isPaid && profile?.role === 'admin',
  }
}

/** The content as this reader may see it — RLS decides, so one query serves every case. */
async function readContent(
  supabase: Client,
  roadmapId: string
): Promise<RoadmapNodeWithResources[]> {
  const { data } = await supabase
    .from('roadmap_nodes')
    .select(CONTENT_FIELDS)
    .eq('roadmap_id', roadmapId)
    .order('position', { ascending: true })

  return data ?? []
}
