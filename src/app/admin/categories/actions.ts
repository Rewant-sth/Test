'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { slugify } from '@/lib/slug'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
})

export async function createCategory(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const parsed = categorySchema.safeParse({ name: formData.get('name') })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('exam_categories').insert({
    name: parsed.data.name,
    slug: slugify(parsed.data.name),
  })

  if (error) {
    return { error: error.code === '23505' ? 'A category with this name already exists' : error.message }
  }

  updateTag(tags.taxonomy)
  updateTag(tags.materials)
  return null
}

export async function deleteCategory(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string

  const supabase = await createClient()
  await supabase.from('exam_categories').delete().eq('id', id)

  updateTag(tags.taxonomy)
  updateTag(tags.materials)
}

const subjectSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  examCategoryId: z.string().uuid('Choose an exam category'),
})

export async function createSubject(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const parsed = subjectSchema.safeParse({
    name: formData.get('name'),
    examCategoryId: formData.get('exam_category_id'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('subjects').insert({
    name: parsed.data.name,
    exam_category_id: parsed.data.examCategoryId,
  })

  if (error) {
    return { error: error.message }
  }

  updateTag(tags.taxonomy)
  updateTag(tags.materials)
  return null
}

export async function deleteSubject(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string

  const supabase = await createClient()
  await supabase.from('subjects').delete().eq('id', id)

  updateTag(tags.taxonomy)
  updateTag(tags.materials)
}
