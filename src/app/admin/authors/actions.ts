'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const authorSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  role: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v : null)),
  bio: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : null)),
  avatarUrl: z
    .string()
    .trim()
    .url()
    .optional()
    .transform((v) => (v ? v : null)),
  posterUrl: z
    .string()
    .trim()
    .url()
    .optional()
    .transform((v) => (v ? v : null)),
  isFeatured: z.coerce.boolean().optional(),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parseAuthorForm(formData: FormData) {
  return authorSchema.safeParse({
    name: field(formData, 'name'),
    role: field(formData, 'role'),
    bio: field(formData, 'bio'),
    avatarUrl: field(formData, 'avatar_url'),
    posterUrl: field(formData, 'poster_url'),
    isFeatured: formData.get('is_featured') === 'on',
  })
}

export async function createAuthor(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()
  const parsed = parseAuthorForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('authors')
    .insert({
      name: parsed.data.name,
      role: parsed.data.role,
      bio: parsed.data.bio,
      avatar_url: parsed.data.avatarUrl,
      poster_url: parsed.data.posterUrl,
      is_featured: parsed.data.isFeatured ?? false,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create author' }
  }

  updateTag(tags.authors)
  redirect(`/admin/authors/${data.id}/edit?created=1`)
}

export async function updateAuthor(
  id: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()
  const parsed = parseAuthorForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('authors')
    .update({
      name: parsed.data.name,
      role: parsed.data.role,
      bio: parsed.data.bio,
      avatar_url: parsed.data.avatarUrl,
      poster_url: parsed.data.posterUrl,
      is_featured: parsed.data.isFeatured ?? false,
    })
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  updateTag(tags.authors)
  updateTag(tags.blogPosts)
  updateTag(tags.materials)
  return null
}

export async function deleteAuthor(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string

  const supabase = await createClient()
  await supabase.from('authors').delete().eq('id', id)

  updateTag(tags.authors)
}
