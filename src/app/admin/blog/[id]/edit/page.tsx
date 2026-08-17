import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { BlogPostForm } from '../../blog-post-form'
import { updateBlogPost } from '../../actions'

export default async function EditBlogPostPage({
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
  const [{ data: post }, { data: authors }] = await Promise.all([
    supabase.from('blog_posts').select('*').eq('id', id).single(),
    supabase.from('authors').select('id, name').order('name'),
  ])

  if (!post) {
    notFound()
  }

  const boundUpdate = updateBlogPost.bind(null, id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit blog post</h1>
        <Link href="/admin/blog" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to posts
        </Link>
      </div>
      {created && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Post created. You can keep editing it below.
        </p>
      )}
      <BlogPostForm
        action={boundUpdate}
        authors={authors ?? []}
        defaults={{
          title: post.title,
          slug: post.slug,
          body: post.body,
          thumbnailUrl: post.thumbnail_url ?? '',
          creditedAuthorId: post.credited_author_id ?? '',
          isPublished: Boolean(post.published_at),
        }}
      />
    </div>
  )
}
