'use server'

import { refresh, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { normalizeConfirmation } from '@/lib/confirm'
import { slugify } from '@/lib/slug'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null))

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, 'Invalid selection')

const roadmapSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  slug: z.string().trim().max(80).optional(),
  summary: optionalText(300),
  description: optionalText(20000),
  examCategoryId: optionalUuid,
  status: z.enum(['draft', 'published', 'archived']),
  sortOrder: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : 0))
    .refine((v) => Number.isInteger(v), 'Order must be a whole number'),
  // The form is a list of the roadmap's own stages and posts the position directly, so
  // there is no arithmetic here to get wrong. Empty means the whole roadmap is free.
  paidFromStage: z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0), 'Pick a stage from the list'),
  price: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), 'Price cannot be negative'),
  paymentInstructions: optionalText(2000),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

/**
 * Both tags, every time. `roadmaps` covers the listing and the sitemap; `roadmap(slug)`
 * covers the path itself. Renaming a roadmap changes its slug, so the old entry is
 * invalidated by the listing tag rather than being left behind under a key nothing reads.
 */
function expireRoadmaps(slug?: string | null) {
  updateTag(tags.roadmaps)
  if (slug) updateTag(tags.roadmap(slug))
}

export async function createRoadmap(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()

  const parsed = roadmapSchema.safeParse({
    title: field(formData, 'title'),
    slug: field(formData, 'slug'),
    summary: field(formData, 'summary'),
    description: field(formData, 'description'),
    examCategoryId: field(formData, 'exam_category_id'),
    status: field(formData, 'status') ?? 'draft',
    sortOrder: field(formData, 'sort_order'),
    paidFromStage: field(formData, 'paid_from_stage'),
    price: field(formData, 'price'),
    paymentInstructions: field(formData, 'payment_instructions'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const slug = slugify(parsed.data.slug || parsed.data.title)
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('roadmaps')
    .insert({
      title: parsed.data.title,
      slug,
      summary: parsed.data.summary,
      description: parsed.data.description,
      exam_category_id: parsed.data.examCategoryId,
      status: parsed.data.status,
      sort_order: parsed.data.sortOrder,
      paid_from_position: parsed.data.paidFromStage,
      price: parsed.data.price,
      payment_instructions: parsed.data.paymentInstructions,
      created_by: admin.id,
    })
    .select('id')
    .single()

  if (error) {
    return {
      error: error.code === '23505' ? 'A roadmap with this slug already exists' : error.message,
    }
  }

  expireRoadmaps(slug)
  // Straight to the outline builder: a roadmap with no stages is not worth looking at, and
  // this is where the author was always going next.
  redirect(`/admin/roadmaps/${data.id}/nodes`)
}

export async function updateRoadmap(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const id = field(formData, 'id')
  if (!id) return { error: 'Missing roadmap' }

  const parsed = roadmapSchema.safeParse({
    title: field(formData, 'title'),
    slug: field(formData, 'slug'),
    summary: field(formData, 'summary'),
    description: field(formData, 'description'),
    examCategoryId: field(formData, 'exam_category_id'),
    status: field(formData, 'status') ?? 'draft',
    sortOrder: field(formData, 'sort_order'),
    paidFromStage: field(formData, 'paid_from_stage'),
    price: field(formData, 'price'),
    paymentInstructions: field(formData, 'payment_instructions'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const slug = slugify(parsed.data.slug || parsed.data.title)
  const supabase = await createClient()

  // The old slug has a cache entry of its own, so it has to be invalidated too.
  const { data: existing } = await supabase.from('roadmaps').select('slug').eq('id', id).single()

  const { error } = await supabase
    .from('roadmaps')
    .update({
      title: parsed.data.title,
      slug,
      summary: parsed.data.summary,
      description: parsed.data.description,
      exam_category_id: parsed.data.examCategoryId,
      status: parsed.data.status,
      sort_order: parsed.data.sortOrder,
      paid_from_position: parsed.data.paidFromStage,
      price: parsed.data.price,
      payment_instructions: parsed.data.paymentInstructions,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) {
    return {
      error: error.code === '23505' ? 'A roadmap with this slug already exists' : error.message,
    }
  }

  expireRoadmaps(slug)
  if (existing?.slug && existing.slug !== slug) expireRoadmaps(existing.slug)
  return null
}

export async function deleteRoadmap(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const slug = formData.get('slug') as string
  const typed = (formData.get('confirm_title') as string | null) ?? ''

  const supabase = await createClient()

  // The typed name is re-checked here against the title read from the database, exactly as
  // deleteEvent() does: the dialog's disabled button guards against a slip, this is what
  // makes the confirmation a condition of the delete rather than a decoration a
  // directly-posted form can skip.
  const { data: roadmap } = await supabase
    .from('roadmaps')
    .select('title')
    .eq('id', id)
    .maybeSingle()

  if (!roadmap) {
    redirect('/admin/roadmaps')
  }

  if (normalizeConfirmation(typed) !== normalizeConfirmation(roadmap.title)) {
    return
  }

  await supabase.from('roadmaps').delete().eq('id', id)

  expireRoadmaps(slug)
  redirect('/admin/roadmaps')
}

// ---- Nodes ---------------------------------------------------------------------------

const nodeSchema = z.object({
  roadmapId: z.string().uuid(),
  parentId: optionalUuid,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: optionalText(2000),
  kind: z.enum(['stage', 'topic', 'optional']),
})

export async function addNode(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()

  const parsed = nodeSchema.safeParse({
    roadmapId: field(formData, 'roadmap_id'),
    parentId: field(formData, 'parent_id'),
    title: field(formData, 'title'),
    description: field(formData, 'description'),
    kind: field(formData, 'kind') ?? 'topic',
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()

  // Appended to the end of whichever list it joins — the stages on the spine, or the
  // children of one stage. Positions are only ever compared within one parent, so a gap left
  // by a delete costs nothing and is not worth compacting.
  const siblings = supabase
    .from('roadmap_nodes')
    .select('position')
    .eq('roadmap_id', parsed.data.roadmapId)
    .order('position', { ascending: false })
    .limit(1)

  const { data: lastSibling } = await (parsed.data.parentId
    ? siblings.eq('parent_id', parsed.data.parentId)
    : siblings.is('parent_id', null))

  const last = lastSibling?.[0]?.position ?? -1

  const { error } = await supabase.from('roadmap_nodes').insert({
    roadmap_id: parsed.data.roadmapId,
    parent_id: parsed.data.parentId,
    title: parsed.data.title,
    description: parsed.data.description,
    // A node hanging off a stage is never itself a stage; the layout draws one level.
    kind: parsed.data.parentId && parsed.data.kind === 'stage' ? 'topic' : parsed.data.kind,
    position: last + 1,
  })

  if (error) return { error: error.message }

  await expireByRoadmap(parsed.data.roadmapId)
  refresh()
  return null
}

export async function updateNode(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()

  const id = field(formData, 'id')
  const roadmapId = field(formData, 'roadmap_id')
  if (!id || !roadmapId) return { error: 'Missing node' }

  const parsed = z
    .object({
      title: z.string().trim().min(1, 'Title is required').max(200),
      description: optionalText(2000),
      kind: z.enum(['stage', 'topic', 'optional']),
    })
    .safeParse({
      title: field(formData, 'title'),
      description: field(formData, 'description'),
      kind: field(formData, 'kind') ?? 'topic',
    })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('roadmap_nodes')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      kind: parsed.data.kind,
    })
    .eq('id', id)

  if (error) return { error: error.message }

  await expireByRoadmap(roadmapId)
  refresh()
  return null
}

export async function deleteNode(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const roadmapId = formData.get('roadmap_id') as string

  const supabase = await createClient()
  // Children cascade in the database; node_count is recomputed by trigger rather than
  // decremented, precisely because one delete can remove several rows.
  await supabase.from('roadmap_nodes').delete().eq('id', id)

  await expireByRoadmap(roadmapId)
  refresh()
}

/**
 * Reordering by swapping positions with the neighbour, rather than rewriting the whole list.
 * Up/down buttons keep this a plain server form — no drag-and-drop, so it works before
 * hydration and with JavaScript off, like the rest of the panel.
 */
export async function moveNode(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const roadmapId = formData.get('roadmap_id') as string
  const direction = formData.get('direction') === 'up' ? 'up' : 'down'

  const supabase = await createClient()
  const { data: node } = await supabase
    .from('roadmap_nodes')
    .select('id, parent_id, position')
    .eq('id', id)
    .single()

  if (!node) return

  let siblings = supabase
    .from('roadmap_nodes')
    .select('id, position')
    .eq('roadmap_id', roadmapId)
    .order('position', { ascending: true })

  siblings = node.parent_id
    ? siblings.eq('parent_id', node.parent_id)
    : siblings.is('parent_id', null)

  const { data: ordered } = await siblings
  const list = ordered ?? []
  const index = list.findIndex((row) => row.id === id)
  const swapWith = direction === 'up' ? list[index - 1] : list[index + 1]

  if (!swapWith) return

  // Two writes rather than one statement: PostgREST has no swap, and the positions are only
  // ever read relative to each other, so a brief duplicate between them changes nothing.
  await supabase.from('roadmap_nodes').update({ position: swapWith.position }).eq('id', id)
  await supabase.from('roadmap_nodes').update({ position: node.position }).eq('id', swapWith.id)

  await expireByRoadmap(roadmapId)
  refresh()
}

// ---- Resources -----------------------------------------------------------------------

export async function addResource(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const nodeId = field(formData, 'node_id')
  const roadmapId = field(formData, 'roadmap_id')
  if (!nodeId || !roadmapId) return { error: 'Missing node' }

  const target = field(formData, 'target') ?? ''
  const label = field(formData, 'label') ?? null
  const url = field(formData, 'url') ?? null

  // The database enforces exactly one target; this turns that into a message rather than a
  // constraint violation the admin has to decode.
  const [kind, value] = target.split(':')
  const row: {
    node_id: string
    material_id?: string
    blog_post_id?: string
    url?: string
    label?: string | null
  } = { node_id: nodeId }

  if (kind === 'material' && value) {
    row.material_id = value
    row.label = label
  } else if (kind === 'blog' && value) {
    row.blog_post_id = value
    row.label = label
  } else if (url) {
    if (!label) return { error: 'A link needs a label' }
    row.url = url
    row.label = label
  } else {
    return { error: 'Pick a material or blog post, or paste a link' }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('roadmap_resources').insert(row)

  if (error) return { error: error.message }

  await expireByRoadmap(roadmapId)
  refresh()
  return null
}

export async function deleteResource(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const roadmapId = formData.get('roadmap_id') as string

  const supabase = await createClient()
  await supabase.from('roadmap_resources').delete().eq('id', id)

  await expireByRoadmap(roadmapId)
  refresh()
}

/** The node actions know the roadmap id but not its slug, which is what the tag needs. */
async function expireByRoadmap(roadmapId: string) {
  const supabase = await createClient()
  const { data } = await supabase.from('roadmaps').select('slug').eq('id', roadmapId).single()
  expireRoadmaps(data?.slug)
}

// ---- Paid access ---------------------------------------------------------------------

const grantSchema = z.object({
  roadmapId: z.string().uuid(),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  note: optionalText(300),
})

/**
 * Granting after somebody has paid. There is no gateway to confirm against, so this is a
 * deliberate manual act by an admin — the same way a paid event registration is marked paid.
 */
export async function grantRoadmapAccess(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const parsed = grantSchema.safeParse({
    roadmapId: field(formData, 'roadmap_id'),
    email: field(formData, 'email'),
    note: field(formData, 'note'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_grant_roadmap_access', {
    p_roadmap_id: parsed.data.roadmapId,
    p_email: parsed.data.email,
    // The parameter defaults to NULL, and the generated type models that as optional rather
    // than nullable — so an absent note is sent as absent. Identical outcome in the database.
    p_note: parsed.data.note ?? undefined,
  })

  if (error) return { error: error.message }
  if (data === 'no_account') {
    return {
      error: `${parsed.data.email} has never signed in. Ask them to sign in with Google once, then grant it.`,
    }
  }

  refresh()
  return null
}

export async function revokeRoadmapAccess(formData: FormData): Promise<void> {
  await requireAdmin()

  const roadmapId = formData.get('roadmap_id') as string
  const userId = formData.get('user_id') as string

  const supabase = await createClient()
  await supabase
    .from('roadmap_access')
    .delete()
    .eq('roadmap_id', roadmapId)
    .eq('user_id', userId)

  refresh()
}
