import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'
import type { Enums } from '@/lib/supabase/database.types'

const LIST_FIELDS =
  'id, title, description, material_type, thumbnail_url, year_applicable, is_paid, comment_count, like_count, exam_category_id'

const DETAIL_FIELDS =
  '*, exam_category:exam_categories(name), subject:subjects(name), credited_author:authors(name, role, avatar_url)'

export type MaterialFilters = {
  category: string
  subject: string
  type: string
  sort: { column: string; ascending: boolean }
}

/** Categories and subjects: the vocabulary the filter UI is built from, rarely edited. */
export async function getTaxonomy() {
  'use cache'
  cacheLife('days')
  cacheTag(tags.taxonomy)

  const supabase = createPublicClient()
  const [{ data: categories }, { data: subjects }] = await Promise.all([
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
  ])

  return { categories: categories ?? [], subjects: subjects ?? [] }
}

function listQuery(filters: MaterialFilters) {
  const supabase = createPublicClient()
  let query = supabase
    .from('materials')
    .select(LIST_FIELDS)
    // The public list only ever showed published rows; it used to rely on RLS to enforce
    // that, which meant an admin silently saw drafts mixed into the public page. Stating
    // it here keeps the page identical for everyone — drafts live under /admin/materials.
    .eq('status', 'published')
    .order(filters.sort.column, { ascending: filters.sort.ascending })

  if (filters.category) query = query.eq('exam_category_id', filters.category)
  if (filters.subject) query = query.eq('subject_id', filters.subject)
  if (filters.type) query = query.eq('material_type', filters.type as Enums<'material_type'>)

  return query
}

/**
 * Browsing without a search term. Category, subject, type and sort all come from fixed
 * sets, so the number of distinct cache keys stays small and hit rates stay high.
 */
export async function getMaterialsList(filters: MaterialFilters) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.materials)

  const { data } = await listQuery(filters)
  return data ?? []
}

/**
 * Searching. Deliberately uncached: a free-text term is close to unique per visitor, so
 * caching it would fill the cache with entries nothing ever reads again.
 */
export async function searchMaterials(term: string, filters: MaterialFilters) {
  const { data } = await listQuery(filters).or(
    `title.ilike.%${term}%,description.ilike.%${term}%`
  )
  return data ?? []
}

export async function getPublishedMaterial(id: string) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.material(id))

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('materials')
    .select(DETAIL_FIELDS)
    .eq('id', id)
    .eq('status', 'published')
    .maybeSingle()

  return data
}

/** Ids to prerender at build time. */
export async function getPublishedMaterialIds() {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.materials)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('materials')
    .select('id')
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  return (data ?? []).map((row) => row.id)
}

/**
 * The current year, cached so that "is this material out of date?" can be answered
 * during prerendering instead of forcing the page to defer on a clock read.
 */
export async function getCurrentYear() {
  'use cache'
  cacheLife('days')
  return new Date().getFullYear()
}
