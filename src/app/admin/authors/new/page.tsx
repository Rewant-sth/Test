import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'

import { AuthorForm } from '../author-form'
import { createAuthor } from '../actions'

export default async function NewAuthorPage() {
  await requireAdminPage()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New author</h1>
        <Link href="/admin/authors" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to authors
        </Link>
      </div>
      <AuthorForm action={createAuthor} />
    </div>
  )
}
