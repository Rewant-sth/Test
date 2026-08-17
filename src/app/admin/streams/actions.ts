'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { fromNepalDateTimeLocal } from '@/lib/events'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const streamSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : null)),
  url: z.string().trim().url('Enter a full link, starting with https://').max(2000),
  // datetime-local posts "YYYY-MM-DDTHH:mm" with no zone; fromNepalDateTimeLocal() pins it
  // to Nepal time, so the countdown starts when the admin meant it to.
  startsAt: z.string().trim().min(1, 'Start time is required'),
  status: z.enum(['scheduled', 'live', 'ended', 'cancelled']),
  eventId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.string().uuid().safeParse(v).success, 'Invalid event'),
})

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parse(formData: FormData) {
  return streamSchema.safeParse({
    title: field(formData, 'title'),
    description: field(formData, 'description'),
    url: field(formData, 'url'),
    startsAt: field(formData, 'starts_at'),
    status: field(formData, 'status') ?? 'scheduled',
    eventId: field(formData, 'event_id'),
  })
}

export async function createStream(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()

  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase.from('streams').insert({
    title: parsed.data.title,
    description: parsed.data.description,
    url: parsed.data.url,
    starts_at: fromNepalDateTimeLocal(parsed.data.startsAt),
    status: parsed.data.status,
    event_id: parsed.data.eventId,
    created_by: admin.id,
  })

  if (error) return { error: error.message }

  updateTag(tags.streams)
  // The featured-event bar now renders stream state, so it has to expire with it.
  updateTag(tags.events)
  redirect('/admin/streams')
}

export async function updateStream(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const id = field(formData, 'id')
  if (!id) return { error: 'Missing stream' }

  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase
    .from('streams')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      url: parsed.data.url,
      starts_at: fromNepalDateTimeLocal(parsed.data.startsAt),
      status: parsed.data.status,
      event_id: parsed.data.eventId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }

  updateTag(tags.streams)
  updateTag(tags.events)
  redirect('/admin/streams')
}

/**
 * Status changes get their own action because they are the ones done in a hurry — marking a
 * stream live as it starts, or ended when it finishes — and going through the edit form for
 * that would be two extra clicks at the worst moment.
 */
export async function setStreamStatus(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const status = formData.get('status')
  const parsed = z.enum(['scheduled', 'live', 'ended', 'cancelled']).safeParse(status)
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('streams')
    .update({ status: parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)

  updateTag(tags.streams)
  updateTag(tags.events)
}

export async function deleteStream(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = formData.get('id') as string
  const supabase = await createClient()
  await supabase.from('streams').delete().eq('id', id)

  updateTag(tags.streams)
}
