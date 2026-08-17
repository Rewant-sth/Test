import Link from 'next/link'
import { ListChecks, Pencil } from 'lucide-react'

import { ConfirmTypedDeleteButton } from '@/components/confirm-typed-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { secondaryButtonClass } from '@/lib/ui'

import { deleteRoadmap } from './actions'

const STATUS_PILL: Record<string, string> = {
  published: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  draft: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  archived: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
}

export default async function AdminRoadmapsPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: roadmaps } = await supabase
    .from('roadmaps')
    .select('id, slug, title, summary, status, node_count, sort_order, exam_category:exam_categories(name)')
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Roadmaps</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Study paths: what to cover, in what order, and the material for each step.
          </p>
        </div>
        <Link href="/admin/roadmaps/new" className={secondaryButtonClass}>
          + New roadmap
        </Link>
      </div>

      {(roadmaps ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          No roadmaps yet. Create one to get started.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(roadmaps ?? []).map((roadmap) => (
            <li
              key={roadmap.id}
              className="flex flex-col gap-3 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/14.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/roadmaps/${roadmap.id}/nodes`}
                    className="font-medium text-zinc-950 hover:underline dark:text-zinc-50"
                  >
                    {roadmap.title}
                  </Link>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_PILL[roadmap.status]}`}
                  >
                    {roadmap.status}
                  </span>
                  {roadmap.exam_category && (
                    <span className="text-sm text-zinc-400">{roadmap.exam_category.name}</span>
                  )}
                </div>
                {roadmap.summary && (
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{roadmap.summary}</p>
                )}
                <span className="mt-1 flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  {roadmap.node_count} {roadmap.node_count === 1 ? 'node' : 'nodes'}
                </span>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <Link
                  href={`/admin/roadmaps/${roadmap.id}/nodes`}
                  className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                >
                  Build the path →
                </Link>
                <Link
                  href={`/admin/roadmaps/${roadmap.id}/edit`}
                  className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Link>
                <form action={deleteRoadmap}>
                  <input type="hidden" name="id" value={roadmap.id} />
                  <input type="hidden" name="slug" value={roadmap.slug} />
                  {/* Typed confirmation, like deleting an event: this takes every node and
                      every reader's progress with it. */}
                  <ConfirmTypedDeleteButton
                    expected={roadmap.title}
                    heading="Delete this roadmap?"
                    consequence={`Its ${roadmap.node_count} ${
                      roadmap.node_count === 1 ? 'node' : 'nodes'
                    }, their linked resources, and every reader's progress on them are deleted with it. This cannot be undone.`}
                  />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
