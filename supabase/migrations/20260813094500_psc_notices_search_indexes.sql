-- Indexes for the vacancy list's search and ordering.
--
-- Neither is urgent today: the table is 169 rows and 336 kB, and the search query plans at
-- 1.9ms. They are here because the mirror only ever grows — it gains notices every week and
-- nothing is deleted — and both are cheap enough that adding them now costs less than
-- noticing later.

create extension if not exists pg_trgm with schema extensions;

-- A leading-wildcard ILIKE (`'%term%'`) cannot use a btree index at all: btree orders by
-- prefix, and there is no prefix to look up. A trigram index breaks every value into
-- three-character runs and indexes those, which is the one structure that can answer "does
-- this contain that substring" without reading every row.
--
-- The expression matches what the query actually filters on — both titles, together — so one
-- index serves a search whether the hit is in the Nepali or the English text. Trigrams are
-- script-agnostic, so Devanagari is indexed on the same terms as the Latin text.
create index if not exists psc_notices_search_trgm_idx
  on public.psc_notices
  using gin ((title || ' ' || coalesce(title_en, '')) extensions.gin_trgm_ops);

-- Matches the list's ORDER BY exactly, including the NULLS LAST, so the planner can walk the
-- index instead of sorting the result set. The existing single-column index on discovered_at
-- cannot do that: the tiebreakers are what make the order deterministic under pagination, and
-- they are precisely what it is missing.
create index if not exists psc_notices_order_idx
  on public.psc_notices (discovered_at desc, upload_date desc nulls last, psc_id desc);
