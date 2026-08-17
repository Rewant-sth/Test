/**
 * The tag vocabulary for every cached public read.
 *
 * These replace the path lists the admin actions used to maintain by hand. A path list
 * has to name every surface that happens to show a thing — an event appears on `/`,
 * `/events` and `/events/[slug]` — and it silently goes stale the day a new surface is
 * added and someone forgets to add the path. A tag is attached at the point the data is
 * read, so a new page that reads events is invalidated by the existing `updateTag` call
 * without anyone remembering to go back and edit it.
 */
export const tags = {
  blogPosts: 'blog-posts',
  blogPost: (slug: string) => `blog-post:${slug}`,
  materials: 'materials',
  material: (id: string) => `material:${id}`,
  /** Categories and subjects: the taxonomy the materials filters are built from. */
  taxonomy: 'taxonomy',
  events: 'events',
  event: (slug: string) => `event:${slug}`,
  authors: 'authors',
  streams: 'streams',
  roadmaps: 'roadmaps',
  roadmap: (slug: string) => `roadmap:${slug}`,
  /**
   * The mirror of psc.gov.np's notice feed. Nothing calls `updateTag` for this one — the
   * rows are written by the cron rather than by an admin action, so the short cacheLife on
   * the read is what keeps the page current.
   */
  vacancyNotices: 'vacancy-notices',
  /** Admin-curated YouTube videos on the landing page. */
  videos: 'videos',
  /** The quiz bank — which domains exist and how many published questions they hold. */
  quizQuestions: 'quiz-questions',
  /**
   * The leaderboards. Nothing calls `updateTag` for these: every answered question moves a
   * rating, so an invalidation-on-write scheme would invalidate constantly and cache nothing.
   * The short `cacheLife` on the read is what keeps them current, and a board that is up to a
   * minute old is a board nobody can tell from a live one.
   */
  leaderboards: 'leaderboards',
} as const
