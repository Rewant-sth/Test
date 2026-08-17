import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'

// `excerpt` rather than `body`: list views only ever render a two-line preview, and the
// column is generated from body by the database, so it cannot drift from the article.
const LIST_FIELDS = 'id, title, slug, excerpt, thumbnail_url, published_at, comment_count'

/** The subset the landing strip and the "More from the blog" rail render. */
const CARD_FIELDS = 'id, title, slug, excerpt, thumbnail_url, published_at'

/**
 * One page of published posts. `page` is part of the cache key, so each page of the
 * archive is its own entry rather than the whole list being one uncacheable blob.
 */
export async function getBlogPage(page: number, pageSize: number) {
  'use cache'
  // Hours rather than days because of comment_count: comments are written straight to
  // Supabase from the browser, so no server action passes through to expire this tag.
  // Edits to the posts themselves still show up immediately via updateTag.
  cacheLife('hours')
  cacheTag(tags.blogPosts)

  const from = (page - 1) * pageSize
  const supabase = createPublicClient()
  const { data, count } = await supabase
    .from('blog_posts')
    .select(LIST_FIELDS, { count: 'exact' })
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .range(from, from + pageSize - 1)

  return { posts: data ?? [], total: count ?? 0 }
}

/** The handful of posts the landing page shows. */
export async function getLatestBlogPosts(limit: number) {
  'use cache'
  cacheLife('days')
  cacheTag(tags.blogPosts)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('blog_posts')
    .select(CARD_FIELDS)
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .limit(limit)

  return data ?? []
}

const POST_FIELDS =
  '*, author:profiles(display_name), credited_author:authors(name, role, avatar_url)'

/**
 * A published post. Drafts are deliberately not returned here: the anon client cannot see
 * them anyway, and caching a per-viewer answer under a shared key would leak one. The page
 * falls back to the session client when this misses, which is what still lets an admin
 * preview an unpublished post.
 */
export async function getPublishedBlogPost(slug: string) {
  'use cache'
  cacheLife('days')
  cacheTag(tags.blogPost(slug))

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('blog_posts')
    .select(POST_FIELDS)
    .eq('slug', slug)
    .not('published_at', 'is', null)
    .maybeSingle()

  return data
}

/** The "More from the blog" strip: newest posts other than the one being read. */
export async function getRelatedBlogPosts(excludeId: string, limit: number) {
  'use cache'
  cacheLife('days')
  cacheTag(tags.blogPosts)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('blog_posts')
    .select(CARD_FIELDS)
    .not('published_at', 'is', null)
    .neq('id', excludeId)
    .order('published_at', { ascending: false })
    .limit(limit)

  return data ?? []
}

/** Slugs to prerender at build time. */
export async function getPublishedBlogSlugs() {
  'use cache'
  cacheLife('days')
  cacheTag(tags.blogPosts)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('blog_posts')
    .select('slug')
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })

  return (data ?? []).map((row) => row.slug)
}
