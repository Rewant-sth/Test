import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { MaterialForm } from '../material-form'
import { createMaterial } from '../actions'

export default async function NewMaterialPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const [{ data: categories }, { data: subjects }, { data: authors }] = await Promise.all([
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
    supabase.from('authors').select('id, name').order('name'),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New material</h1>
        <Link href="/admin/materials" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to materials
        </Link>
      </div>
      <MaterialForm
        categories={categories ?? []}
        subjects={subjects ?? []}
        authors={authors ?? []}
        action={createMaterial}
      />
    </div>
  )
}
