import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'

/**
 * Public reads for study roadmaps.
 *
 * Same arrangement as queries/events.ts: the cookie-free client, so these live inside a
 * `use cache` scope and ship in the prerendered shell. Everything here is identical for
 * every visitor — the per-user half (which nodes somebody has finished) is read separately
 * at request time and must never end up in one of these entries.
 *
 * Drafts are excluded here rather than left to RLS, so an admin browsing the public pages
 * sees what a visitor sees.
 */

const LIST_FIELDS =
  'id, slug, title, summary, status, node_count, sort_order, price, paid_from_position, exam_category:exam_categories(name)'

const DETAIL_FIELDS =
  'id, slug, title, summary, description, status, node_count, price, paid_from_position, payment_instructions, exam_category:exam_categories(name, slug)'

const RESOURCE_FIELDS =
  'id, node_id, label, url, position, material:materials(id, title, material_type, status), blog_post:blog_posts(id, title, slug, published_at)'

// Nodes with their resources nested, in one query. roadmap_resources has a foreign key to
// roadmap_nodes, so PostgREST can embed them — and RLS still applies inside the embed, which
// is what keeps the paid stages withheld.
export const CONTENT_FIELDS = `id, parent_id, title, description, kind, position, resources:roadmap_resources(${RESOURCE_FIELDS})`

/** Every roadmap a visitor may see, in the order an admin arranged them. */
export async function getPublicRoadmaps() {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.roadmaps)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('roadmaps')
    .select(LIST_FIELDS)
    .in('status', ['published', 'archived'])
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true })

  return data ?? []
}

export async function getPublicRoadmap(slug: string) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.roadmap(slug))

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('roadmaps')
    .select(DETAIL_FIELDS)
    .eq('slug', slug)
    .in('status', ['published', 'archived'])
    .maybeSingle()

  return data
}

/**
 * The whole path in one read: every node, each with its resources nested. The shape is
 * assembled by `buildRoadmapTree()`, where it can be reasoned about on its own rather than
 * in a render loop.
 */
export async function getRoadmapContent(roadmapId: string, slug: string) {
  // Read through the anon client, which RLS now limits to the free stages. That is the
  // point: this entry is shared by every visitor, so it must hold the free-tier view and
  // nothing more. A reader who has paid gets the locked resources fetched separately
  // through their own session — see loadUnlockedResources() on the roadmap page.
  'use cache'
  cacheLife('hours')
  cacheTag(tags.roadmap(slug))

  const supabase = createPublicClient()

  // One round trip instead of two. It used to fetch the nodes, wait, then fetch resources
  // for those node ids — and a round trip to Postgres costs far more than the query does
  // (the node lookup plans at a quarter of a millisecond).
  const { data } = await supabase
    .from('roadmap_nodes')
    .select(CONTENT_FIELDS)
    .eq('roadmap_id', roadmapId)
    .order('position', { ascending: true })

  return data ?? []
}

/** Slugs to prerender at build time, matching getPublicEventSlugs(). */
export async function getPublicRoadmapSlugs() {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.roadmaps)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('roadmaps')
    .select('slug')
    .in('status', ['published', 'archived'])
    .order('sort_order', { ascending: true })

  return (data ?? []).map((row) => row.slug)
}
