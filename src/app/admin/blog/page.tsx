import Link from 'next/link'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { secondaryButtonClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { deleteBlogPost } from './actions'

export default async function AdminBlogPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: posts } = await supabase
    .from('blog_posts')
    .select('id, title, slug, published_at, comment_count')
    .order('created_at', { ascending: false })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Blog posts</h1>
        <Link href="/admin/blog/new" className={secondaryButtonClass}>
          + New post
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-black/8 text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
              <th className="py-2 pr-4 font-medium">Title</th>
              <th className="py-2 pr-4 font-medium">Comments</th>
              <th className="py-2 pr-4 font-medium">Status</th>
              <th className="py-2 pr-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(posts ?? []).map((post) => (
              <tr key={post.id} className="border-b border-black/8 dark:border-white/14.5">
                <td className="py-2 pr-4">
                  <Link href={`/admin/blog/${post.id}/edit`} className="font-medium hover:underline">
                    {post.title}
                  </Link>
                </td>
                <td className="py-2 pr-4 text-zinc-500 dark:text-zinc-400">{post.comment_count}</td>
                <td className="py-2 pr-4">
                  <span
                    className={
                      post.published_at
                        ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'rounded-full bg-zinc-200 px-2 py-0.5 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }
                  >
                    {post.published_at ? 'Published' : 'Draft'}
                  </span>
                </td>
                <td className="py-2 pr-4">
                  <form action={deleteBlogPost}>
                    <input type="hidden" name="id" value={post.id} />
                    <ConfirmDeleteButton confirmMessage={`Delete "${post.title}"? This cannot be undone.`}>
                      Delete
                    </ConfirmDeleteButton>
                  </form>
                </td>
              </tr>
            ))}
            {(posts ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-zinc-500 dark:text-zinc-400">
                  No blog posts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
