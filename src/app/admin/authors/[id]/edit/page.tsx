import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { AuthorForm } from '../../author-form'
import { updateAuthor } from '../../actions'

export default async function EditAuthorPage({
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
  const { data: author } = await supabase.from('authors').select('*').eq('id', id).single()

  if (!author) {
    notFound()
  }

  const boundUpdate = updateAuthor.bind(null, id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit author</h1>
        <Link href="/admin/authors" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to authors
        </Link>
      </div>
      {created && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Author created. You can keep editing below.
        </p>
      )}
      <AuthorForm
        action={boundUpdate}
        defaults={{
          name: author.name,
          role: author.role ?? '',
          bio: author.bio ?? '',
          avatarUrl: author.avatar_url ?? '',
          posterUrl: author.poster_url ?? '',
          isFeatured: author.is_featured,
        }}
      />
    </div>
  )
}
