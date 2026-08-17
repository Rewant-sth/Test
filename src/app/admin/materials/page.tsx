import Link from 'next/link'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { secondaryButtonClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { toggleMaterialStatus, deleteMaterial } from './actions'

export default async function AdminMaterialsPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: materials } = await supabase
    .from('materials')
    .select('id, title, material_type, status, is_paid, year_applicable, comment_count, storage_path')
    .order('created_at', { ascending: false })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Materials</h1>
        <Link href="/admin/materials/new" className={secondaryButtonClass}>
          + New material
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-black/8 text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
              <th className="py-2 pr-4 font-medium">Title</th>
              <th className="py-2 pr-4 font-medium">Type</th>
              <th className="py-2 pr-4 font-medium">Year</th>
              <th className="py-2 pr-4 font-medium">Comments</th>
              <th className="py-2 pr-4 font-medium">Status</th>
              <th className="py-2 pr-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(materials ?? []).map((m) => (
              <tr key={m.id} className="border-b border-black/8 dark:border-white/14.5">
                <td className="py-2 pr-4">
                  <Link href={`/admin/materials/${m.id}/edit`} className="font-medium hover:underline">
                    {m.title}
                  </Link>
                  {m.is_paid && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Paid
                    </span>
                  )}
                </td>
                <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">{m.material_type}</td>
                <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">{m.year_applicable ?? '—'}</td>
                <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">{m.comment_count}</td>
                <td className="py-2 pr-4">
                  <span
                    className={
                      m.status === 'published'
                        ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'rounded-full bg-zinc-200 px-2 py-0.5 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }
                  >
                    {m.status}
                  </span>
                </td>
                <td className="py-2 pr-4">
                  <div className="flex items-center gap-2">
                    <form action={toggleMaterialStatus}>
                      <input type="hidden" name="id" value={m.id} />
                      <input
                        type="hidden"
                        name="next_status"
                        value={m.status === 'published' ? 'archived' : 'published'}
                      />
                      <button type="submit" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
                        {m.status === 'published' ? 'Archive' : 'Publish'}
                      </button>
                    </form>
                    <form action={deleteMaterial}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="storage_path" value={m.storage_path ?? ''} />
                      <ConfirmDeleteButton confirmMessage={`Delete "${m.title}"? This cannot be undone.`}>
                        Delete
                      </ConfirmDeleteButton>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {(materials ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-zinc-500 dark:text-zinc-400">
                  No materials yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
