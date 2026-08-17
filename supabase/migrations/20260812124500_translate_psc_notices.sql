-- English titles for the commission's notices.
--
-- Stored rather than translated per request. A notice title never changes once published,
-- so translating on render would mean paying Gemini for the same 169 strings on every page
-- view, and putting a third-party API on the critical path of a page that has to load.
-- Translating once at ingest makes the page a plain database read again.
--
-- Nullable on purpose, and there is no backfill here. `title_en` starts null for every row
-- and the hourly ingest fills a batch at a time, so the column is correct-but-incomplete
-- for a few hours rather than the migration depending on an API key.
alter table public.psc_notices
  add column if not exists title_en text,
  add column if not exists translated_at timestamptz;

-- The work queue. A partial index because the interesting rows are the untranslated ones,
-- and once the backlog is cleared that is a handful of rows out of thousands.
create index if not exists psc_notices_untranslated_idx
  on public.psc_notices (discovered_at)
  where title_en is null;
