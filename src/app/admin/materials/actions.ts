'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, 'Invalid selection')

const materialSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    description: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .transform((v) => (v ? v : null)),
    subjectId: optionalUuid,
    examCategoryId: optionalUuid,
    creditedAuthorId: optionalUuid,
    materialType: z.enum(['pdf', 'notes', 'link', 'video_link']),
    externalUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null)),
    storagePath: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null)),
    thumbnailUrl: z
      .string()
      .trim()
      .url()
      .optional()
      .transform((v) => (v ? v : null)),
    yearApplicable: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null)),
    isPaid: z.coerce.boolean().optional(),
    price: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null)),
    status: z.enum(['published', 'archived']),
  })
  .refine(
    (data) =>
      data.materialType === 'link' || data.materialType === 'video_link'
        ? !!data.externalUrl && z.string().url().safeParse(data.externalUrl).success
        : true,
    { message: 'A valid URL is required for link/video materials', path: ['externalUrl'] }
  )
  .refine(
    (data) => (data.materialType === 'pdf' || data.materialType === 'notes' ? !!data.storagePath : true),
    { message: 'Upload a file for PDF/notes materials', path: ['storagePath'] }
  )
  .refine((data) => (data.isPaid ? !!data.price && data.price > 0 : true), {
    message: 'Set a price greater than 0 for paid materials',
    path: ['price'],
  })

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parseMaterialForm(formData: FormData) {
  return materialSchema.safeParse({
    title: field(formData, 'title'),
    description: field(formData, 'description'),
    subjectId: field(formData, 'subject_id'),
    examCategoryId: field(formData, 'exam_category_id'),
    creditedAuthorId: field(formData, 'credited_author_id'),
    materialType: field(formData, 'material_type'),
    externalUrl: field(formData, 'external_url'),
    storagePath: field(formData, 'storage_path'),
    thumbnailUrl: field(formData, 'thumbnail_url'),
    yearApplicable: field(formData, 'year_applicable'),
    isPaid: formData.get('is_paid') === 'on',
    price: field(formData, 'price'),
    status: field(formData, 'status'),
  })
}

export async function createMaterial(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()
  const parsed = parseMaterialForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('materials')
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      subject_id: parsed.data.subjectId,
      exam_category_id: parsed.data.examCategoryId,
      credited_author_id: parsed.data.creditedAuthorId,
      material_type: parsed.data.materialType,
      external_url: parsed.data.externalUrl,
      storage_path: parsed.data.storagePath,
      thumbnail_url: parsed.data.thumbnailUrl,
      year_applicable: parsed.data.yearApplicable,
      is_paid: parsed.data.isPaid ?? false,
      price: parsed.data.price,
      status: parsed.data.status,
      created_by: admin.id,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create material' }
  }

  updateTag(tags.materials)
  redirect(`/admin/materials/${data.id}/edit?created=1`)
}

export async function updateMaterial(
  id: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()
  const parsed = parseMaterialForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()

  // Clean up the old file if it was replaced with a new upload.
  const previousPath = formData.get('previous_storage_path') as string | null
  if (previousPath && parsed.data.storagePath && previousPath !== parsed.data.storagePath) {
    await supabase.storage.from('materials').remove([previousPath])
  }

  const { error } = await supabase
    .from('materials')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      subject_id: parsed.data.subjectId,
      exam_category_id: parsed.data.examCategoryId,
      credited_author_id: parsed.data.creditedAuthorId,
      material_type: parsed.data.materialType,
      external_url: parsed.data.externalUrl,
      storage_path: parsed.data.storagePath,
      thumbnail_url: parsed.data.thumbnailUrl,
      year_applicable: parsed.data.yearApplicable,
      is_paid: parsed.data.isPaid ?? false,
      price: parsed.data.price,
      status: parsed.data.status,
    })
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  updateTag(tags.materials)
  updateTag(tags.material(id))
  return null
}

export async function toggleMaterialStatus(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const nextStatus = formData.get('next_status') as 'published' | 'archived'

  const supabase = await createClient()
  await supabase.from('materials').update({ status: nextStatus }).eq('id', id)

  updateTag(tags.materials)
  updateTag(tags.material(id))
}

export async function deleteMaterial(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = formData.get('id') as string
  const storagePath = formData.get('storage_path') as string | null

  const supabase = await createClient()
  await supabase.from('materials').delete().eq('id', id)
  if (storagePath) {
    await supabase.storage.from('materials').remove([storagePath])
  }

  updateTag(tags.materials)
}
