'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { youtubeVideoId } from '@/lib/streams'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const videoSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : null)),
  url: z
    .string()
    .trim()
    .url('Enter a full link, starting with https://')
    .max(2000)
    // Checked at the door rather than left to fail silently on the landing page: a link with
    // no recognisable video id renders a card with no thumbnail, and the admin would have no
    // idea why. youtubeVideoId() handles watch, share, /live/, /embed/ and /shorts/ forms.
    .refine((v) => youtubeVideoId(v) !== null, 'That does not look like a YouTube video link'),
  position: z.coerce
    .number()
    .int('Order must be a whole number')
    .min(0, 'Order cannot be negative')
    .max(9999)
    .default(0),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parse(formData: FormData) {
  return videoSchema.safeParse({
    title: field(formData, 'title'),
    description: field(formData, 'description'),
    url: field(formData, 'url'),
    position: field(formData, 'position') ?? 0,
  })
}

export async function createVideo(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()

  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase.from('videos').insert({
    title: parsed.data.title,
    description: parsed.data.description,
    url: parsed.data.url,
    position: parsed.data.position,
    created_by: admin.id,
  })

  if (error) return { error: error.message }

  updateTag(tags.videos)
  redirect('/admin/videos')
}

export async function updateVideo(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const id = field(formData, 'id')
  if (!id) return { error: 'Missing video' }

  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase
    .from('videos')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      url: parsed.data.url,
      position: parsed.data.position,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }

  updateTag(tags.videos)
  redirect('/admin/videos')
}

export async function deleteVideo(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const supabase = await createClient()
  await supabase.from('videos').delete().eq('id', id)

  updateTag(tags.videos)
}
