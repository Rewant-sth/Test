import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { MaterialForm } from '../../material-form'
import { updateMaterial } from '../../actions'

export default async function EditMaterialPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ created?: string }>
}) {
  await requireAdminPage()

  const { id } = await params
  const { created } = await searchParams
  const supabase = await createClient()

  const [{ data: material }, { data: categories }, { data: subjects }, { data: authors }] = await Promise.all([
    supabase.from('materials').select('*').eq('id', id).single(),
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
    supabase.from('authors').select('id, name').order('name'),
  ])

  if (!material) {
    notFound()
  }

  const boundUpdate = updateMaterial.bind(null, id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit material</h1>
        <Link href="/admin/materials" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to materials
        </Link>
      </div>
      {created && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Material created. You can keep editing it below.
        </p>
      )}
      <MaterialForm
        categories={categories ?? []}
        subjects={subjects ?? []}
        authors={authors ?? []}
        action={boundUpdate}
        defaults={{
          title: material.title,
          description: material.description ?? '',
          subjectId: material.subject_id ?? '',
          examCategoryId: material.exam_category_id ?? '',
          creditedAuthorId: material.credited_author_id ?? '',
          materialType: material.material_type,
          externalUrl: material.external_url ?? '',
          storagePath: material.storage_path ?? '',
          thumbnailUrl: material.thumbnail_url ?? '',
          yearApplicable: material.year_applicable?.toString() ?? '',
          isPaid: material.is_paid,
          price: material.price?.toString() ?? '',
          status: material.status,
        }}
      />
    </div>
  )
}
