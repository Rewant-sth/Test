import { Suspense } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'

import { AuthorByline } from '@/components/author-byline'
import { CommentSection } from '@/components/comments/comment-section'
import { ShareButton } from '@/components/share-button'
import { getCurrentProfile } from '@/lib/auth'
import { getCommentsForTarget } from '@/lib/comments'
import {
  getPublishedBlogPost,
  getPublishedBlogSlugs,
  getRelatedBlogPosts,
} from '@/lib/queries/blog'
import { sanitizeBlogHtml } from '@/lib/sanitize'
import { NO_SUCH_SLUG, orPlaceholder } from '@/lib/static-params'
import { toShareDescription } from '@/lib/site'
import { cardClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

/** Every published post gets a static shell at build time. */
export async function generateStaticParams() {
  const slugs = await getPublishedBlogSlugs()
  return orPlaceholder(
    slugs.map((slug) => ({ slug })),
    { slug: NO_SUCH_SLUG }
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = await getPublishedBlogPost(slug)

  if (!post) return {}

  const description = toShareDescription(
    post.excerpt ?? '',
    'A post from the AceLoksewa blog.'
  )
  const images = post.thumbnail_url ? [post.thumbnail_url] : undefined

  return {
    title: post.title,
    description,
    openGraph: {
      type: 'article',
      title: post.title,
      description,
      url: `/blog/${slug}`,
      publishedTime: post.published_at ?? undefined,
      images,
    },
    twitter: {
      card: images ? 'summary_large_image' : 'summary',
      title: post.title,
      description,
      images,
    },
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  // Published posts come from the cache and prerender. Anything else is either a draft
  // an admin is previewing or a 404, and only that path pays for a session read.
  const post = await getPublishedBlogPost(slug)
  if (!post) {
    return (
      <Suspense fallback={null}>
        <UnpublishedPost slug={slug} />
      </Suspense>
    )
  }

  return <Article post={post} />
}

/** The draft-preview path: gated by RLS, so a non-admin gets the same 404 as anyone. */
async function UnpublishedPost({ slug }: { slug: string }) {
  const supabase = await createClient()
  const { data: post } = await supabase
    .from('blog_posts')
    .select('*, author:profiles(display_name), credited_author:authors(name, role, avatar_url)')
    .eq('slug', slug)
    .maybeSingle()

  if (!post) {
    notFound()
  }

  return <Article post={post} />
}

// The published query narrows published_at to non-null; the draft-preview path does not,
// so the shared shape keeps it nullable.
type Post = Omit<NonNullable<Awaited<ReturnType<typeof getPublishedBlogPost>>>, 'published_at'> & {
  published_at: string | null
}

async function Article({ post }: { post: Post }) {
  const otherPosts = await getRelatedBlogPosts(post.id, 3)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-6 sm:py-8">
      <Link href="/blog" className="flex items-center gap-1.5 text-base text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
        <ArrowLeft className="h-4 w-4" />
        All posts
      </Link>

      <article className="flex min-w-0 flex-col gap-3">
        {post.thumbnail_url && (
          <Image
            src={post.thumbnail_url}
            alt=""
            width={1536}
            height={864}
            sizes="(min-width: 768px) 48rem, 100vw"
            priority
            className="aspect-video w-full rounded-xl object-cover"
          />
        )}
        <h1 className="text-3xl font-semibold break-words text-zinc-950 sm:text-4xl dark:text-zinc-50">{post.title}</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {post.credited_author ? (
            <AuthorByline
              name={post.credited_author.name}
              role={post.credited_author.role}
              avatarUrl={post.credited_author.avatar_url}
            />
          ) : post.author?.display_name ? (
            <span className="text-base text-zinc-500 dark:text-zinc-400">{post.author.display_name}</span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3">
            {post.published_at && (
              <span className="text-base text-zinc-400">{new Date(post.published_at).toLocaleDateString()}</span>
            )}
            <ShareButton title={post.title} align="right" />
          </div>
        </div>
        <div
          className="blog-content max-w-none"
          dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(post.body) }}
        />
      </article>

      {otherPosts.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-black/8 pt-6 dark:border-white/14.5">
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">More from the blog</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {otherPosts.map((other) => (
              <Link
                key={other.id}
                href={`/blog/${other.slug}`}
                className={`${cardClass} flex flex-col gap-1.5 p-0 transition-colors hover:border-black/20 dark:hover:border-white/30`}
              >
                {other.thumbnail_url ? (
                  <Image
                    src={other.thumbnail_url}
                    alt=""
                    width={512}
                    height={288}
                    sizes="(min-width: 640px) 16rem, 100vw"
                    className="aspect-video w-full rounded-t-xl object-cover"
                  />
                ) : (
                  <div className="aspect-video w-full rounded-t-xl bg-zinc-100 dark:bg-zinc-800" />
                )}
                <div className="flex flex-col gap-1.5 p-4">
                  <h3 className="line-clamp-2 text-base font-medium text-zinc-950 dark:text-zinc-50">{other.title}</h3>
                  <p className="line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">{other.excerpt}</p>
                  {other.published_at && (
                    <span className="mt-auto pt-1 text-sm text-zinc-400">
                      {new Date(other.published_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <hr className="border-black/8 dark:border-white/14.5" />

      {/* Comments carry per-viewer state (who upvoted what, whether you can moderate),
          so they stream in rather than holding up the article. */}
      <Suspense fallback={<CommentsSkeleton />}>
        <Comments postId={post.id} />
      </Suspense>
    </div>
  )
}

async function Comments({ postId }: { postId: string }) {
  const profile = await getCurrentProfile()
  const { comments, upvotedIds } = await getCommentsForTarget('blog_post', postId, profile?.id ?? null)

  return (
    <CommentSection
      targetType="blog_post"
      targetId={postId}
      initialComments={comments}
      initialUpvotedIds={upvotedIds}
      viewer={
        profile
          ? {
              id: profile.id,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              isAdmin: profile.role === 'admin',
            }
          : null
      }
    />
  )
}

function CommentsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden="true">
      <div className="h-6 w-32 rounded bg-black/[.06] dark:bg-white/[.08]" />
      <div className="h-24 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
    </div>
  )
}
