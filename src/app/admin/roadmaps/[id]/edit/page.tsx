import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from 'lucide-react'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { RoadmapForm } from '../../roadmap-form'
import { updateRoadmap } from '../../actions'

export default async function EditRoadmapPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()

  const [{ data: roadmap }, { data: categories }] = await Promise.all([
    supabase
      .from('roadmaps')
      .select(
        'id, slug, title, summary, description, exam_category_id, status, sort_order, paid_from_position, price, payment_instructions'
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('exam_categories').select('id, name').order('name'),
  ])

  // Stages only — the paid boundary is a stage, and a topic cannot start one.
  const { data: stages } = await supabase
    .from('roadmap_nodes')
    .select('position, title')
    .eq('roadmap_id', id)
    .is('parent_id', null)
    .order('position', { ascending: true })

  if (!roadmap) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit roadmap</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/roadmaps/${roadmap.slug}`}
            className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </Link>
          <Link
            href={`/admin/roadmaps/${id}/access`}
            className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            Who has access →
          </Link>
          <Link
            href={`/admin/roadmaps/${id}/nodes`}
            className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            Build the path →
          </Link>
        </div>
      </div>

      <RoadmapForm
        action={updateRoadmap}
        categories={categories ?? []}
        stages={stages ?? []}
        values={roadmap}
      />
    </div>
  )
}
