/**
 * Client for the Public Service Commission's notice feed.
 *
 * psc.gov.np is a Vue single-page app: the document it serves is a 2.8KB shell containing
 * `<div id="front-psc"></div>` and nothing else. There is no markup to parse, so the usual
 * scraping stack does not apply here — cheerio would find zero rows and report success, and
 * a headless browser cannot run on Vercel's Node runtime.
 *
 * What the app actually calls is a JSON API on the same host (`window.axios.defaults.baseURL
 * = origin + '/front'`), which is what this module talks to. That makes the contract a
 * schema rather than a set of selectors, and Zod is what enforces it: if the shape changes,
 * ingestion fails loudly with a parse error instead of quietly writing empty titles.
 *
 * The API is public and unauthenticated but undocumented, so it carries no compatibility
 * promise. Everything below is written on the assumption that it will eventually change.
 */

import { z } from 'zod'

const PSC_ORIGIN = 'https://psc.gov.np'

/** The category the site's own "विज्ञापनसम्बन्धी सूचनाहरू" menu item points at. */
export const NOTICE_ADVERTISEMENT_SLUG = 'notice-advertisement'

/**
 * Sent by the SPA on every request. Laravel keys `expectsJson()` off it, and without it
 * the framework is entitled to answer a browser-shaped Accept header with the HTML shell.
 */
const REQUEST_HEADERS = {
  'X-Requested-With': 'XMLHttpRequest',
  Accept: 'application/json',
  // A blank or scripted UA is the first thing a WAF rule keys on. This is a polite,
  // low-volume client and it should look like one rather than like nothing at all.
  'User-Agent': 'AceLoksewaBot/1.0 (+https://aceloksewa.com; vacancy notice reader)',
} as const

/**
 * Upstream sends `size: null`, `exam_date: null` and similar on most rows, and adds fields
 * without warning. Only what is actually read is declared, and `.catch()` on the soft
 * fields keeps one malformed attachment from failing an entire page — a notice with a
 * broken file link is still a notice worth telling people about.
 */
const fileSchema = z.object({
  location: z.string().catch(''),
  name: z.string().catch(''),
  extension: z.string().nullish().catch(null),
})

const noticeSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  // Present on every row observed, but upstream types it as nullable and a few older rows
  // in other categories leave it empty. Falls back to `title` at the call site.
  title_np: z.string().nullish(),
  slug: z.string().nullish(),
  // ISO dates as strings. Not coerced to Date here: `upload_date_bs` has no Date to be
  // coerced to, and keeping both as text means they are stored the way they arrived.
  upload_date: z.string().nullish(),
  upload_date_bs: z.string().nullish(),
  files: z.array(fileSchema).nullish(),
})

const responseSchema = z.object({
  data: z.object({
    category: z.object({
      id: z.number().int(),
      name: z.string(),
      name_np: z.string().nullish(),
      slug: z.string(),
    }),
    children: z.object({
      data: z.array(noticeSchema),
      current_page: z.number().int(),
      last_page: z.number().int(),
      total: z.number().int(),
    }),
  }),
})

export type PscNotice = z.infer<typeof noticeSchema>

/** A notice flattened into the shape `psc_notices` stores. */
export type PscNoticeRow = {
  psc_id: number
  title: string
  title_np: string | null
  slug: string | null
  upload_date: string | null
  upload_date_bs: string | null
  file_url: string | null
  file_name: string | null
}

export type PscFetchResult =
  | { ok: true; notices: PscNoticeRow[]; page: number; lastPage: number; total: number }
  | { ok: false; error: string }

/** Upstream returns absolute URLs today, but a relative one would silently 404 in an email. */
function absoluteFileUrl(location: string): string | null {
  const trimmed = location.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `${PSC_ORIGIN}/${trimmed.replace(/^\/+/, '')}`
}

function toRow(notice: PscNotice): PscNoticeRow {
  // The commission publishes in Nepali; `title` and `title_np` hold the same Devanagari
  // string on current rows. Preferring whichever is non-empty means a row that fills only
  // one of them still gets a usable title.
  const primary = notice.title_np?.trim() || notice.title.trim()
  const attachment = notice.files?.find((file) => file.location.trim())

  return {
    psc_id: notice.id,
    title: primary,
    title_np: notice.title_np?.trim() || null,
    slug: notice.slug?.trim() || null,
    // Guard the format rather than trusting it: these go into a `date` column, and a
    // surprise like '0000-00-00' would fail the insert for the whole batch.
    upload_date: /^\d{4}-\d{2}-\d{2}$/.test(notice.upload_date ?? '') ? notice.upload_date! : null,
    upload_date_bs: /^\d{4}-\d{2}-\d{2}$/.test(notice.upload_date_bs ?? '')
      ? notice.upload_date_bs!
      : null,
    file_url: attachment ? absoluteFileUrl(attachment.location) : null,
    file_name: attachment?.name?.trim() || null,
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * One page of notices, newest first.
 *
 * Retries only what is worth retrying: a network error or a 5xx/429 is a bad moment, while
 * a 404 means the endpoint moved and trying again three times just delays the alert. The
 * backoff is 500ms then 1500ms, which fits comfortably inside the cron's time budget.
 */
export async function fetchNoticePage(page = 1, attempts = 3): Promise<PscFetchResult> {
  const url =
    `${PSC_ORIGIN}/front/category/${NOTICE_ADVERTISEMENT_SLUG}` +
    `?page=${page}&search=&from_date=&to_date=&fiscal_year_id=`

  let lastError = 'Unknown error'

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) await sleep(attempt === 1 ? 500 : 1500)

    let response: Response
    try {
      response = await fetch(url, {
        headers: REQUEST_HEADERS,
        // This route is the freshness check. A cached response would make the cron a
        // no-op that reports success.
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      })
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error'
      continue
    }

    if (!response.ok) {
      lastError = `PSC responded ${response.status}`
      // 4xx other than 429 is a contract problem, not a transient one.
      if (response.status < 500 && response.status !== 429) {
        return { ok: false, error: lastError }
      }
      continue
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      // Reached when Laravel serves the SPA shell instead of JSON — the exact symptom of
      // the endpoint having been moved or put behind a challenge.
      return { ok: false, error: 'PSC returned a non-JSON body (endpoint may have moved)' }
    }

    const parsed = responseSchema.safeParse(payload)
    if (!parsed.success) {
      return { ok: false, error: `PSC payload did not match the expected shape: ${parsed.error.issues[0]?.message ?? 'unknown field'}` }
    }

    const { children } = parsed.data.data
    return {
      ok: true,
      notices: children.data.map(toRow),
      page: children.current_page,
      lastPage: children.last_page,
      total: children.total,
    }
  }

  return { ok: false, error: lastError }
}

/**
 * Several pages, oldest-to-newest within the range fetched.
 *
 * Routine runs read page 1 only — ten rows covers an hour of a feed that gains a handful of
 * entries a week. `maxPages` is for the initial seed, which walks the whole history once so
 * the mirror starts complete instead of pretending everything published before today is new.
 *
 * Stops at the first failed page rather than pressing on: a partial history with a hole in
 * the middle is worse than a short one, because the hole is invisible afterwards.
 */
export async function fetchNotices(maxPages = 1): Promise<PscFetchResult & { pagesRead?: number }> {
  const first = await fetchNoticePage(1)
  if (!first.ok) return first

  const collected = [...first.notices]
  const limit = Math.min(maxPages, first.lastPage)
  let pagesRead = 1

  for (let page = 2; page <= limit; page += 1) {
    // Deliberate spacing. This is someone else's government server and the seed is the
    // only time it is asked for more than one page.
    await sleep(400)
    const next = await fetchNoticePage(page)
    if (!next.ok) {
      return { ...first, notices: collected, pagesRead }
    }
    collected.push(...next.notices)
    pagesRead += 1
  }

  return { ...first, notices: collected, pagesRead }
}
