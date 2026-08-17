import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'

import { Pagination } from '@/components/pagination'
import { cardClass } from '@/lib/ui'
import { getBlogPage } from '@/lib/queries/blog'
import { PostListSkeleton } from './post-list-skeleton'

const PAGE_SIZE = 10

// The heading ships in the static shell; only the list depends on ?page, which is
// runtime data. Each page of the archive is cached separately behind that boundary.
export default function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Blog</h1>
      <Suspense fallback={<PostListSkeleton count={4} />}>
        <PostList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function PostList({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number(pageParam) || 1)

  const { posts, total } = await getBlogPage(page, PAGE_SIZE)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <>
      <div className="flex flex-col gap-4">
        {posts.map((post) => (
          <Link
            key={post.id}
            href={`/blog/${post.slug}`}
            className={`${cardClass} flex flex-col gap-4 transition-colors hover:border-black/20 sm:flex-row dark:hover:border-white/30`}
          >
            {post.thumbnail_url && (
              <Image
                src={post.thumbnail_url}
                alt=""
                width={384}
                height={216}
                sizes="(min-width: 640px) 12rem, 100vw"
                className="aspect-video w-full shrink-0 rounded-lg object-cover sm:w-48"
              />
            )}
            <div className="flex min-w-0 flex-col gap-2">
              <h2 className="text-xl font-medium break-words text-zinc-950 dark:text-zinc-50">{post.title}</h2>
              <p className="line-clamp-2 text-base text-zinc-500 dark:text-zinc-400">{post.excerpt}</p>
              <div className="mt-auto flex items-center gap-3 text-sm text-zinc-400">
                <span>{new Date(post.published_at!).toLocaleDateString()}</span>
                <span>{post.comment_count} comments</span>
              </div>
            </div>
          </Link>
        ))}
        {posts.length === 0 && (
          <p className="text-center text-base text-zinc-500 dark:text-zinc-400">No posts published yet.</p>
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} basePath="/blog" />
    </>
  )
}
