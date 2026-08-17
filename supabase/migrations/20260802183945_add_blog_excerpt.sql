-- The blog index, the landing page strip and the "More from the blog" rail each rendered a
-- two-line preview by selecting the whole `body` and stripping its tags in JS. That pulled
-- every article's full HTML out of Postgres, stored it in the cache entry, and serialised it
-- into the RSC payload — all to show ~120 characters. Bodies may also carry base64 `data:`
-- images (sanitize.ts allows them on <img>), so a single row could be very large.
--
-- A stored generated column moves that work to write time and once per row. It is derived
-- rather than written, so no server action, form or backfill has to know about it, and
-- existing rows are computed as part of this statement.
--
-- The expression mirrors stripHtmlToText(): drop tags, collapse whitespace, trim. Both
-- regexp_replace and btrim are immutable, which is what a generated column requires.
-- 300 characters is well past what `line-clamp-2` can show and past the ~160 that search
-- engines render for a description.
alter table public.blog_posts
  add column excerpt text
  generated always as (
    left(
      btrim(
        regexp_replace(
          regexp_replace(body, '<[^>]*>', ' ', 'g'),
          '\s+', ' ', 'g'
        )
      ),
      300
    )
  ) stored;

comment on column public.blog_posts.excerpt is
  'Plain-text preview derived from body. Read by list views so they never select the full article.';
