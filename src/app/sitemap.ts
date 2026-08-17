import type { MetadataRoute } from 'next'

import { siteUrl } from '@/lib/seo'
import { createClient } from '@/lib/supabase/server'

export const revalidate = 3600 

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient()

  const [{ data: posts }, { data: materials }, { data: roadmaps }] = await Promise.all([
    supabase
      .from('blog_posts')
      .select('slug, published_at')
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false }),
    supabase
      .from('materials')
      .select('id, updated_at, created_at')
      .eq('status', 'published')
      .order('updated_at', { ascending: false }),
    // Drafts are excluded here rather than left to RLS, so an admin generating the sitemap
    // does not publish links visitors cannot open.
    supabase
      .from('roadmaps')
      .select('slug, updated_at')
      .in('status', ['published', 'archived'])
      .order('sort_order', { ascending: true }),
  ])

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/materials`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/roadmaps`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/vacancies`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      // The one Arena page that is public. The rest is behind a sign-in and stays out of here.
      url: `${siteUrl}/badges`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ]

  const blogRoutes: MetadataRoute.Sitemap = (posts ?? []).map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: post.published_at ? new Date(post.published_at) : new Date(),
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  const materialRoutes: MetadataRoute.Sitemap = (materials ?? []).map((material) => ({
    url: `${siteUrl}/materials/${material.id}`,
    lastModified: new Date(material.updated_at ?? material.created_at ?? Date.now()),
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  const roadmapRoutes: MetadataRoute.Sitemap = (roadmaps ?? []).map((roadmap) => ({
    url: `${siteUrl}/roadmaps/${roadmap.slug}`,
    lastModified: new Date(roadmap.updated_at ?? Date.now()),
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  return [...staticRoutes, ...blogRoutes, ...materialRoutes, ...roadmapRoutes]
}
