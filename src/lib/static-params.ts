/**
 * Placeholders for `generateStaticParams` when a table is empty.
 *
 * Cache Components requires `generateStaticParams` to return at least one entry so it can
 * prerender the route and validate it — an empty array raises `empty-generate-static-params`
 * and fails the whole build. That is fine while content exists, but it means deleting the
 * last blog post takes the build down, and it did: `/blog/[slug]` stopped building the
 * moment `blog_posts` was emptied, with nothing wrong in the code.
 *
 * Returning one param that matches nothing keeps a route buildable while it is empty. The
 * page's own miss path handles it — every one of these routes already answers an unknown
 * slug with notFound() — so what gets prerendered is that 404, and real content still
 * renders on demand through `dynamicParams`, which is on by default.
 */

/** Slugs come from lib/slug.ts, which never produces leading underscores. */
export const NO_SUCH_SLUG = '__none__'

/**
 * Materials key on a uuid column, so the placeholder has to parse as one — a plain
 * sentinel string would make PostgREST reject the query instead of just missing.
 */
export const NO_SUCH_ID = '00000000-0000-0000-0000-000000000000'

/** `params` for the route, or the placeholder when there is nothing to prerender. */
export function orPlaceholder<T>(params: T[], placeholder: T): T[] {
  return params.length > 0 ? params : [placeholder]
}
