import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { BlogPostForm } from '../blog-post-form'
import { createBlogPost } from '../actions'

export default async function NewBlogPostPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: authors } = await supabase.from('authors').select('id, name').order('name')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New blog post</h1>
        <Link href="/admin/blog" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to posts
        </Link>
      </div>
      <BlogPostForm action={createBlogPost} authors={authors ?? []} />
    </div>
  )
}
