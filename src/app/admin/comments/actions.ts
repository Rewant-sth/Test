'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { createClient } from '@/lib/supabase/server'

export async function resolveFlag(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const flagId = formData.get('flag_id') as string

  const supabase = await createClient()
  await supabase
    .from('comment_flags')
    .update({ resolved_at: new Date().toISOString(), resolved_by: admin.id })
    .eq('id', flagId)

}

export async function deleteFlaggedComment(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const commentId = formData.get('comment_id') as string
  const flagId = formData.get('flag_id') as string | null

  const supabase = await createClient()
  await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', commentId)
  if (flagId) {
    await supabase
      .from('comment_flags')
      .update({ resolved_at: new Date().toISOString(), resolved_by: admin.id })
      .eq('id', flagId)
  }

  updateTag(tags.materials)
  updateTag(tags.blogPosts)
}

export async function promoteToMaterial(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const commentId = formData.get('comment_id') as string
  const body = formData.get('body') as string

  const supabase = await createClient()
  const title = body.length > 80 ? `${body.slice(0, 77)}...` : body

  // Resource suggestions are links only, so the URL can go straight into the material
  // rather than leaving an admin to copy it out of the description by hand.
  let externalUrl: string | null = null
  try {
    const url = new URL(body.trim())
    if (url.protocol === 'http:' || url.protocol === 'https:') externalUrl = url.href
  } catch {
    // Pre-link-only suggestions are free text; they just arrive without a URL.
  }

  const { data, error } = await supabase
    .from('materials')
    .insert({
      title,
      description: body,
      external_url: externalUrl,
      material_type: 'link',
      status: 'archived',
      created_by: admin.id,
    })
    .select('id')
    .single()

  if (error || !data) {
    return
  }

  redirect(`/admin/materials/${data.id}/edit?promoted_from=${commentId}`)
}
