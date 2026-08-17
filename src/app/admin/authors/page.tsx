import Link from 'next/link'
import { Star } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { secondaryButtonClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { deleteAuthor } from './actions'

export default async function AdminAuthorsPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: authors } = await supabase
    .from('authors')
    .select('id, name, role, avatar_url, is_featured')
    .order('name')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Authors</h1>
        <Link href="/admin/authors/new" className={secondaryButtonClass}>
          + New author
        </Link>
      </div>

      <div className="flex flex-col gap-3">
        {(authors ?? []).map((author) => (
          <div
            key={author.id}
            className="flex items-center gap-4 rounded-xl border border-black/8 bg-white p-4 dark:border-white/14.5 dark:bg-zinc-900"
          >
            {author.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin-only avatar preview
              <img src={author.avatar_url} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {author.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <Link href={`/admin/authors/${author.id}/edit`} className="flex items-center gap-1.5 font-medium hover:underline">
                {author.name}
                {author.is_featured && <Star className="h-3.5 w-3.5 fill-accent text-accent" />}
              </Link>
              {author.role && <p className="text-sm text-zinc-500 dark:text-zinc-400">{author.role}</p>}
            </div>
            <form action={deleteAuthor}>
              <input type="hidden" name="id" value={author.id} />
              <ConfirmDeleteButton confirmMessage={`Delete "${author.name}"? Content credited to them will show no author.`}>
                Delete
              </ConfirmDeleteButton>
            </form>
          </div>
        ))}
        {(authors ?? []).length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No authors yet. Add one to credit writers and designers on blog posts and materials.
          </p>
        )}
      </div>
    </div>
  )
}
