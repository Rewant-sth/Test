'use server'

import { refresh, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { normalizeConfirmation } from '@/lib/confirm'
import { tags } from '@/lib/cache-tags'
import { fromNepalDateTimeLocal } from '@/lib/events'
import { slugify } from '@/lib/slug'
import { createClient } from '@/lib/supabase/server'
import type { Enums, TablesUpdate } from '@/lib/supabase/database.types'

export type ActionState = { error: string } | null

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, 'Invalid selection')

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null))

// datetime-local posts "YYYY-MM-DDTHH:mm" with no zone; fromNepalDateTimeLocal() pins it
// to Nepal time so the stored instant matches what the admin typed.
const optionalDateTime = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? fromNepalDateTimeLocal(v) : null))

const eventSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    slug: z.string().trim().max(80).optional(),
    summary: optionalText(300),
    description: optionalText(20000),
    posterUrl: optionalText(2000),
    bannerUrl: optionalText(2000),
    isOnline: z.boolean(),
    venue: optionalText(300),
    onlineUrl: optionalText(2000),
    startsAt: z.string().trim().min(1, 'Start date and time is required'),
    endsAt: optionalDateTime,
    registrationOpensAt: optionalDateTime,
    registrationClosesAt: optionalDateTime,
    capacity: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isInteger(v) && v > 0), 'Capacity must be a whole number above 0'),
    price: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isFinite(v) && v >= 0), 'Price cannot be negative'),
    paymentInstructions: optionalText(2000),
    examCategoryId: optionalUuid,
    hostAuthorId: optionalUuid,
    status: z.enum(['draft', 'published', 'cancelled']),
    isFeatured: z.boolean(),
  })
  .transform((data) => ({ ...data, startsAt: fromNepalDateTimeLocal(data.startsAt) }))
  .refine((data) => !data.endsAt || new Date(data.endsAt) >= new Date(data.startsAt), {
    message: 'The end time cannot be before the start time',
    path: ['endsAt'],
  })
  // Venue and joining link are deliberately not required: both are often settled after the
  // event is announced, and the public pages fall back to "to be announced".
  .refine((data) => !data.price || data.price === 0 || !!data.paymentInstructions, {
    message: 'A paid event needs payment instructions',
    path: ['paymentInstructions'],
  })

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parseEventForm(formData: FormData) {
  return eventSchema.safeParse({
    title: field(formData, 'title'),
    slug: field(formData, 'slug'),
    summary: field(formData, 'summary'),
    description: field(formData, 'description'),
    posterUrl: field(formData, 'poster_url'),
    bannerUrl: field(formData, 'banner_url'),
    isOnline: formData.get('is_online') === 'on',
    venue: field(formData, 'venue'),
    onlineUrl: field(formData, 'online_url'),
    startsAt: field(formData, 'starts_at'),
    endsAt: field(formData, 'ends_at'),
    registrationOpensAt: field(formData, 'registration_opens_at'),
    registrationClosesAt: field(formData, 'registration_closes_at'),
    capacity: field(formData, 'capacity'),
    price: field(formData, 'price'),
    paymentInstructions: field(formData, 'payment_instructions'),
    examCategoryId: field(formData, 'exam_category_id'),
    hostAuthorId: field(formData, 'host_author_id'),
    status: field(formData, 'status'),
    isFeatured: formData.get('is_featured') === 'on',
  })
}

type ParsedEvent = NonNullable<ReturnType<typeof parseEventForm>['data']>

function toRow(data: ParsedEvent) {
  return {
    title: data.title,
    summary: data.summary,
    description: data.description,
    poster_url: data.posterUrl,
    banner_url: data.bannerUrl,
    is_online: data.isOnline,
    // Whichever field the other mode uses is cleared, so a venue left over from an
    // earlier edit cannot show up on an event that is now online-only.
    venue: data.isOnline ? null : data.venue,
    online_url: data.isOnline ? data.onlineUrl : null,
    starts_at: data.startsAt,
    ends_at: data.endsAt,
    registration_opens_at: data.registrationOpensAt,
    registration_closes_at: data.registrationClosesAt,
    capacity: data.capacity,
    price: data.price,
    payment_instructions: data.paymentInstructions,
    exam_category_id: data.examCategoryId,
    host_author_id: data.hostAuthorId,
    status: data.status as Enums<'event_status'>,
    is_featured: data.isFeatured,
  }
}

/**
 * At most one event holds the landing-page slot, so promoting one demotes the rest.
 * An admin never has to remember to clear the previous highlight.
 */
async function clearFeaturedExcept(
  supabase: Awaited<ReturnType<typeof createClient>>,
  keepId?: string
) {
  const query = supabase.from('events').update({ is_featured: false }).eq('is_featured', true)
  await (keepId ? query.neq('id', keepId) : query)
}

/**
 * One call covers every surface that shows events — the listing, the landing page strip,
 * and the event's own page — because each of those reads through a scope tagged this way.
 * The admin pages are not in here: they read through the session client, which is never
 * cached, so they are always current.
 */
function expireEvents(slug?: string) {
  updateTag(tags.events)
  if (slug) updateTag(tags.event(slug))
}

export async function createEvent(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()
  const parsed = parseEventForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const slug = slugify(parsed.data.slug || parsed.data.title)
  if (!slug) {
    return { error: 'Could not build a URL from that title — set the slug by hand' }
  }

  const supabase = await createClient()
  if (parsed.data.isFeatured) {
    await clearFeaturedExcept(supabase)
  }

  const { data, error } = await supabase
    .from('events')
    .insert({ ...toRow(parsed.data), slug, created_by: admin.id })
    .select('id')
    .single()

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'Another event already uses that URL slug' }
    }
    return { error: error?.message ?? 'Failed to create event' }
  }

  expireEvents(slug)
  redirect(`/admin/events/${data.id}/edit?created=1`)
}

export async function updateEvent(
  id: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()
  const parsed = parseEventForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const slug = slugify(parsed.data.slug || parsed.data.title)
  if (!slug) {
    return { error: 'Could not build a URL from that title — set the slug by hand' }
  }

  const supabase = await createClient()
  if (parsed.data.isFeatured) {
    await clearFeaturedExcept(supabase, id)
  }

  const { error } = await supabase
    .from('events')
    .update({ ...toRow(parsed.data), slug, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    if (error.code === '23505') {
      return { error: 'Another event already uses that URL slug' }
    }
    return { error: error.message }
  }

  // The slug may have just changed, so the old path needs clearing too.
  const previousSlug = formData.get('previous_slug')
  if (typeof previousSlug === 'string' && previousSlug && previousSlug !== slug) {
    expireEvents(previousSlug)
  }
  expireEvents(slug)
  return null
}

export async function setEventStatus(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string
  const status = formData.get('next_status') as Enums<'event_status'>

  const supabase = await createClient()
  await supabase.from('events').update({ status }).eq('id', id)

  expireEvents(slug)
}

export async function toggleEventFeatured(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string
  const next = formData.get('next_featured') === 'true'

  const supabase = await createClient()
  if (next) {
    await clearFeaturedExcept(supabase, id)
  }
  await supabase.from('events').update({ is_featured: next }).eq('id', id)

  expireEvents(slug)
}

export async function deleteEvent(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string
  const typed = (formData.get('confirm_title') as string | null) ?? ''

  const supabase = await createClient()

  // The typed name is re-checked here, against the title read from the database rather
  // than anything the form supplied. The dialog's disabled button only guards against a
  // slip; this is what makes the confirmation a condition of the delete rather than a
  // decoration a directly-posted form can skip. Reading the row first also means a stale
  // admin page cannot delete an event that has since been renamed out from under it.
  const { data: event } = await supabase
    .from('events')
    .select('title')
    .eq('id', id)
    .maybeSingle()

  if (!event) {
    redirect('/admin/events')
  }

  if (normalizeConfirmation(typed) !== normalizeConfirmation(event.title)) {
    throw new Error('The typed name did not match this event, so nothing was deleted.')
  }

  await supabase.from('events').delete().eq('id', id)

  expireEvents(slug)
  redirect('/admin/events')
}

export async function updateRegistration(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const attendance = formData.get('attendance') as Enums<'event_attendance'> | null
  const paymentStatus = formData.get('payment_status') as Enums<'event_payment_status'> | null

  // Built as a declared value rather than by spreading conditionals inline. Both forms send
  // exactly the same patch — only the fields the admin actually changed — but the inline
  // spread infers an anonymous all-optional object that the generated Update type rejects,
  // and a named one states what it is.
  const patch: TablesUpdate<'event_registrations'> = {}
  if (attendance) patch.attendance = attendance
  if (paymentStatus) patch.payment_status = paymentStatus

  const supabase = await createClient()
  await supabase.from('event_registrations').update(patch).eq('id', id)

  // Same reason as toggleQuestionStar(): the admin pages read at request time, so there is
  // no tag to invalidate, and without this the select snaps back to the old value while the
  // database holds the new one.
  refresh()
}

export async function removeRegistration(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string

  const supabase = await createClient()
  await supabase.from('event_registrations').delete().eq('id', id)

  // expireEvents() re-tags the public pages, which are cached; refresh() re-renders the
  // admin list the row was just deleted from, which is not.
  expireEvents(slug)
  refresh()
}

export async function setFeedbackVisibility(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string
  const hidden = formData.get('next_hidden') === 'true'

  const supabase = await createClient()
  await supabase.from('event_feedback').update({ is_hidden: hidden }).eq('id', id)

  expireEvents(slug)
}

export async function deleteFeedback(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const slug = formData.get('slug') as string

  const supabase = await createClient()
  await supabase.from('event_feedback').delete().eq('id', id)

  expireEvents(slug)
}
