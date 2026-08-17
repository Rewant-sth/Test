import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'
import { groupSelectedKeywords } from '@/lib/vacancy-keywords'

const NOTICE_FIELDS =
  'id, psc_id, title, title_en, upload_date, upload_date_bs, file_url, discovered_at'

/** How many notices a page of `/vacancies` shows. */
export const VACANCIES_PER_PAGE = 20

/**
 * Most words anyone will type is three or four. The cap exists so a pasted paragraph cannot
 * turn into a filter chain of a hundred conditions — the request is built from this, and its
 * length should not be up to whoever is typing.
 */
const MAX_SEARCH_WORDS = 6

export type VacancyNotice = {
  id: string
  psc_id: number
  title: string
  title_en: string | null
  upload_date: string | null
  upload_date_bs: string | null
  file_url: string | null
  discovered_at: string
}

export type VacancyNoticePage = {
  notices: VacancyNotice[]
  total: number
  totalPages: number
  page: number
  /**
   * The page number is past the end of the result — a hand-edited or stale URL.
   *
   * Distinct from `total === 0`, and the distinction matters: both come back with no rows,
   * but one means "this list is empty" and the other means "this list has plenty, just not
   * here". Collapsing them is what once rendered "No notices yet" on a list of 169.
   */
  pastEnd: boolean
}

/**
 * PostgREST's `or=` filter is a comma/parenthesis-delimited grammar, so those characters in
 * raw user input would change the meaning of the filter rather than be searched for. `%` and
 * `_` are LIKE wildcards and would otherwise let a query match everything. Same treatment the
 * materials search uses, and for the same reasons.
 */
function escapeSearchTerm(term: string): string {
  return term.replace(/[,()%_\\*]/g, ' ').trim()
}

/**
 * The typed query, split into the words that must all appear.
 *
 * Matching the whole query as one substring is what made `Kharidar promotion` return nothing
 * while fourteen notices contained both words — the words are simply never adjacent in that
 * order in a commission title. Splitting first also makes word order irrelevant, which is
 * what anyone typing two words expects.
 */
function searchWords(search: string): string[] {
  return search
    .split(/\s+/)
    .map(escapeSearchTerm)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_WORDS)
}

/**
 * Every `or()` group the query needs: one per selected keyword group, one per typed word.
 *
 * PostgREST ANDs separate conditions together, so each entry narrows the result while the
 * alternatives inside an entry widen it. That single rule gives both behaviours the page
 * promises — chips in one group are alternatives, chips in different groups narrow each
 * other, and every typed word must appear.
 *
 * Keyword terms are safe to interpolate because parseSelectedKeywords() only ever returns
 * values from the curated list. Typed words go through escapeSearchTerm() instead.
 */
function buildFilters(search: string, keywords: string[]): string[] {
  const filters: string[] = []

  for (const group of groupSelectedKeywords(keywords)) {
    filters.push(group.map((t) => `title.ilike.%${t}%,title_en.ilike.%${t}%`).join(','))
  }

  // Both columns per word, so someone typing "Kharidar" matches the English rendering and
  // someone typing "खरिदार" matches what the commission actually published, without either
  // needing to know which language the row was stored in.
  for (const word of searchWords(search)) {
    filters.push(`title.ilike.%${word}%,title_en.ilike.%${word}%`)
  }

  return filters
}

/**
 * One page of the mirrored notice list, newest first, optionally filtered.
 *
 * `discovered_at` leads rather than `upload_date` so the page matches the alerts: the
 * commission occasionally publishes a notice carrying an older date, and something
 * subscribers were just emailed about should not appear halfway down the page.
 *
 * The two tiebreakers are not decoration. `discovered_at` defaults to `now()`, which is the
 * *transaction* timestamp, so every row written by one ingest run shares a value — the seed
 * gave all 169 rows the same instant. Ordering on that column alone leaves the sort inside a
 * batch entirely up to Postgres, which is unstable across queries: with pagination that is
 * worse than a wrong order, because the same notice can appear on two pages while another
 * appears on none. `upload_date` is the real order within a batch, and `psc_id` (upstream's
 * own ascending key) is unique, which is what makes the total order deterministic.
 *
 * `cacheLife('hours')` rather than minutes, with the ingest cron calling
 * `updateTag(tags.vacancyNotices)` when it writes. Expiring every minute meant re-fetching
 * unchanged rows all day for data that only moves once an hour; invalidating on the write
 * instead is both cheaper and *fresher*, since a new notice appears immediately rather than
 * whenever the cache happens to lapse.
 */
export async function getVacancyNoticePage(
  page = 1,
  search = '',
  keywords: string[] = []
): Promise<VacancyNoticePage> {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.vacancyNotices)

  const current = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1
  const from = (current - 1) * VACANCIES_PER_PAGE

  const supabase = createPublicClient()
  const query = supabase.from('psc_notices').select(NOTICE_FIELDS, { count: 'exact' })
  for (const filter of buildFilters(search, keywords)) query.or(filter)

  // The count rides along on this request rather than being asked for separately: PostgREST
  // returns it in the Content-Range header of the same response, so the page costs one round
  // trip instead of two. Worth the awkwardness below, because the database is in Tokyo and
  // each round trip is a real fraction of the render.
  const { data, count, error } = await query
    .order('discovered_at', { ascending: false })
    .order('upload_date', { ascending: false, nullsFirst: false })
    .order('psc_id', { ascending: false })
    .range(from, from + VACANCIES_PER_PAGE - 1)

  // PGRST103 is PostgREST answering an out-of-range `range()` with HTTP 416, and on that
  // status supabase-js hands back a null `count` as well as null data. Treating it as an
  // ordinary failure is what once rendered "No notices yet" on a list of 169 notices, so it
  // is named explicitly: it means the page number is past the end, nothing more. The caller
  // renders "Nothing on this page" for it, which needs no total — so there is nothing to be
  // gained by spending a second request to learn one.
  if (error?.code === 'PGRST103') {
    return { notices: [], total: 0, totalPages: 1, page: current, pastEnd: true }
  }

  const total = count ?? 0

  return {
    notices: (data ?? []) as VacancyNotice[],
    total,
    // At least 1, so an empty result renders "Page 1 of 1" rather than "Page 1 of 0".
    totalPages: Math.max(1, Math.ceil(total / VACANCIES_PER_PAGE)),
    page: current,
    pastEnd: false,
  }
}

/**
 * The handful of notices shown on the landing page.
 *
 * `not('title_en', 'is', null)` is the whole point rather than a nicety: this strip is the
 * English-only surface, so a notice the hourly queue has not reached yet is skipped instead
 * of falling back to Devanagari and breaking that promise. Untranslated rows are never
 * invisible for long — the queue runs hourly — and they are all on `/vacancies` regardless.
 */
export async function getLatestTranslatedNotices(limit = 4): Promise<VacancyNotice[]> {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.vacancyNotices)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('psc_notices')
    .select(NOTICE_FIELDS)
    .not('title_en', 'is', null)
    .order('discovered_at', { ascending: false })
    .order('upload_date', { ascending: false, nullsFirst: false })
    .order('psc_id', { ascending: false })
    .limit(limit)

  return (data ?? []) as VacancyNotice[]
}
