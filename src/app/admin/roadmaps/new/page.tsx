import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { RoadmapForm } from '../roadmap-form'
import { createRoadmap } from '../actions'

export default async function NewRoadmapPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: categories } = await supabase
    .from('exam_categories')
    .select('id, name')
    .order('name')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New roadmap</h1>
        <Link
          href="/admin/roadmaps"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to roadmaps
        </Link>
      </div>

      <p className="max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
        Save this and you will land on the path builder, where the stages and topics go. It
        stays a draft — invisible to visitors — until you publish it.
      </p>

      <RoadmapForm
        action={createRoadmap}
        categories={categories ?? []}
        submitLabel="Create roadmap"
      />
    </div>
  )
}
