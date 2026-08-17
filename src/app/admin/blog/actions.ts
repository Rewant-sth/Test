'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { sanitizeBlogHtml, stripHtmlToText } from '@/lib/sanitize'
import { slugify } from '@/lib/slug'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const postSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  slug: z.string().trim().min(3, 'Slug must be at least 3 characters').max(120),
  body: z
    .string()
    .max(50000, 'Body is too long')
    .refine((html) => stripHtmlToText(html).length >= 10, 'Body must be at least 10 characters'),
  thumbnailUrl: z.string().trim().url().optional(),
  creditedAuthorId: z.string().trim().uuid().optional(),
  publish: z.coerce.boolean().optional(),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parsePostForm(formData: FormData) {
  const rawSlug = (formData.get('slug') as string) || (formData.get('title') as string) || ''
  const parsed = postSchema.safeParse({
    title: formData.get('title'),
    slug: slugify(rawSlug),
    body: formData.get('body'),
    thumbnailUrl: field(formData, 'thumbnail_url'),
    creditedAuthorId: field(formData, 'credited_author_id'),
    publish: formData.get('publish') === 'on',
  })
  if (parsed.success) {
    parsed.data.body = sanitizeBlogHtml(parsed.data.body)
  }
  return parsed
}

export async function createBlogPost(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()
  const parsed = parsePostForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('blog_posts')
    .insert({
      title: parsed.data.title,
      slug: parsed.data.slug,
      body: parsed.data.body,
      thumbnail_url: parsed.data.thumbnailUrl ?? null,
      credited_author_id: parsed.data.creditedAuthorId ?? null,
      author_id: admin.id,
      published_at: parsed.data.publish ? new Date().toISOString() : null,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { error: error?.code === '23505' ? 'A post with this slug already exists' : (error?.message ?? 'Failed to create post') }
  }

  updateTag(tags.blogPosts)
  redirect(`/admin/blog/${data.id}/edit?created=1`)
}

export async function updateBlogPost(
  id: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()
  const parsed = parsePostForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: existing } = await supabase.from('blog_posts').select('slug, published_at').eq('id', id).single()

  const { error } = await supabase
    .from('blog_posts')
    .update({
      title: parsed.data.title,
      slug: parsed.data.slug,
      body: parsed.data.body,
      thumbnail_url: parsed.data.thumbnailUrl ?? null,
      credited_author_id: parsed.data.creditedAuthorId ?? null,
      published_at: parsed.data.publish ? (existing?.published_at ?? new Date().toISOString()) : null,
    })
    .eq('id', id)

  if (error) {
    return { error: error.code === '23505' ? 'A post with this slug already exists' : error.message }
  }

  updateTag(tags.blogPosts)
  // A rename leaves the old slug's entry behind, so both are expired.
  if (existing?.slug) updateTag(tags.blogPost(existing.slug))
  updateTag(tags.blogPost(parsed.data.slug))
  return null
}

export async function deleteBlogPost(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string

  const supabase = await createClient()
  // Read the slug before the row goes, so the post's own cache entry can be expired too.
  const { data: existing } = await supabase.from('blog_posts').select('slug').eq('id', id).single()
  await supabase.from('blog_posts').delete().eq('id', id)

  updateTag(tags.blogPosts)
  if (existing?.slug) updateTag(tags.blogPost(existing.slug))
}
