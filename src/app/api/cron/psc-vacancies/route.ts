import { updateTag } from 'next/cache'
import { NextResponse } from 'next/server'

import { isEmailConfigured, sendEmail } from '@/lib/email'
import { vacancyAlertEmail, type VacancyAlertNotice } from '@/lib/email-templates'
import { isTranslationConfigured, translateNoticeTitles } from '@/lib/gemini'
import { displayNoticeDate } from '@/lib/nepali-date'
import { fetchNotices } from '@/lib/psc'
import { tags } from '@/lib/cache-tags'
import { siteUrl } from '@/lib/site'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Same 550ms as the event mail cycle, for the same reason: Resend's default ceiling is two
 * requests a second, and this route sends in a loop.
 */
const SEND_INTERVAL_MS = 550
const pace = () => new Promise((resolve) => setTimeout(resolve, SEND_INTERVAL_MS))

export const maxDuration = 300
const SEND_BUDGET_MS = 240_000

/**
 * How much history the first run pulls. Seventeen pages is the whole feed as it stands;
 * the cap is here so a future upstream change that reports thousands of pages cannot turn
 * one cron run into a crawl of someone else's server.
 */
const SEED_PAGES = 20

/**
 * The most notices one alert will list. A digest longer than this means something unusual
 * happened — a seed that went wrong, or upstream re-dating its whole archive — and mailing
 * fifty items to everyone is not the right response to that.
 *
 * It has to stay above the ten rows a single page of the feed can add, and that is not a
 * matter of taste. `discovered_at` defaults to now(), which is the transaction timestamp,
 * so every row written by one run shares an identical value. The cursor below advances to
 * the last item's `discovered_at` and the next query is a strict `>`, so a batch cut off in
 * the middle of one timestamp would skip its remainder permanently rather than send it next
 * time. Keeping the cap above the page size means a cut can never land mid-group.
 */
const MAX_NOTICES_PER_ALERT = 15

/**
 * Translation is a work queue, not a step that has to finish. Each run clears up to
 * TRANSLATE_BATCHES × TRANSLATE_BATCH_SIZE rows and leaves the rest for the next hour, which
 * is what lets the column be added without a migration that depends on an API key — the
 * backlog drains on its own, and a Gemini outage costs English titles for an hour rather
 * than blocking ingestion or alerts.
 */
const TRANSLATE_BATCH_SIZE = 25
const TRANSLATE_BATCHES = 2

/**
 * Vacancy alerts: mirror the commission's notice feed, then tell subscribers what is new.
 *
 * Delivery is driven by a per-subscriber cursor (`notified_through`) compared against each
 * notice's `discovered_at`, rather than by a sent/unsent flag on the notice. That choice
 * does three things at once:
 *
 *   - a subscriber who confirms today starts from today, so nobody's welcome mail is the
 *     entire back catalogue;
 *   - a send that fails leaves the cursor where it was, so the next run retries exactly
 *     that address and no other;
 *   - the run can be cut off at any point — the time budget, a deploy, a timeout — without
 *     anyone being mailed twice, because the cursor only moves after Resend accepts.
 *
 * Vercel calls this on the schedule in vercel.json with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET is not set' }, { status: 500 })
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set' }, { status: 500 })
  }

  const startedAt = Date.now()
  const outOfTime = () => Date.now() - startedAt > SEND_BUDGET_MS

  // ---- Ingest --------------------------------------------------------------------
  //
  // An empty mirror means this is the first run, and the whole history is worth having so
  // the site can list it. Every later run reads page one only: ten rows is several weeks of
  // a feed that gains a handful of entries a week, and asking for more would be rude.
  const { count: existing, error: countError } = await supabase
    .from('psc_notices')
    .select('id', { count: 'exact', head: true })

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 })
  }

  const seeding = (existing ?? 0) === 0
  const feed = await fetchNotices(seeding ? SEED_PAGES : 1)

  if (!feed.ok) {
    // A 500 here is deliberate: it is what makes the run show as failed in Vercel's cron
    // log. A silent 200 with zero new notices is indistinguishable from a quiet week, and
    // that is exactly the failure this feature must not have.
    console.error('PSC notice fetch failed:', feed.error)
    return NextResponse.json({ error: feed.error, stage: 'fetch' }, { status: 500 })
  }

  let discovered = 0

  if (feed.notices.length > 0) {
    // ON CONFLICT DO NOTHING on psc_id. Upstream edits titles in place, and overwriting on
    // conflict would rewrite discovered_at semantics for rows people were already told
    // about; a correction to a notice is not a new notice.
    const { data: inserted, error: insertError } = await supabase
      .from('psc_notices')
      .upsert(feed.notices, { onConflict: 'psc_id', ignoreDuplicates: true })
      .select('id')

    if (insertError) {
      console.error('PSC notice write failed:', insertError.message)
      return NextResponse.json({ error: insertError.message, stage: 'write' }, { status: 500 })
    }

    discovered = inserted?.length ?? 0
  }

  // ---- Translate ------------------------------------------------------------------
  //
  // Before the alerts, so a notice that goes out tonight carries its English title rather
  // than getting it an hour later. Oldest-first, so the seed backlog drains in publication
  // order instead of leaving arbitrary holes.
  let translated = 0
  let translationError: string | null = null

  if (isTranslationConfigured()) {
    for (let batch = 0; batch < TRANSLATE_BATCHES; batch += 1) {
      if (outOfTime()) break

      const { data: untranslated } = await supabase
        .from('psc_notices')
        .select('id, title')
        .is('title_en', null)
        .order('discovered_at', { ascending: true })
        .limit(TRANSLATE_BATCH_SIZE)

      if (!untranslated || untranslated.length === 0) break

      const result = await translateNoticeTitles(untranslated.map((row) => row.title))

      if (!result.ok) {
        // Nothing is stamped, so the same rows are retried next run. Recorded in the
        // response rather than thrown: ingestion and alerts have their own value and
        // should not fail because a translation did.
        translationError = result.error
        console.error('Notice translation failed:', result.error)
        break
      }

      const now = new Date().toISOString()
      for (const [index, english] of result.translations) {
        const row = untranslated[index]
        if (!row) continue
        await supabase
          .from('psc_notices')
          .update({ title_en: english, translated_at: now })
          .eq('id', row.id)
        translated += 1
      }

      // A batch that came back with nothing usable would otherwise spin on the same rows
      // for every remaining iteration.
      if (result.translations.size === 0) break
    }
  }

  if (seeding) {
    // Everything just written is history, not news. Any confirmed subscriber that somehow
    // predates the mirror is moved past it rather than mailed seventeen pages of archive.
    await supabase
      .from('vacancy_subscribers')
      .update({ notified_through: new Date().toISOString() })
      .not('confirmed_at', 'is', null)

    if (discovered > 0 || translated > 0) {
      updateTag(tags.vacancyNotices)
    }

    return NextResponse.json({
      ok: true,
      seeded: true,
      pagesRead: feed.pagesRead ?? 1,
      discovered,
      translated,
      translationError,
      total: feed.total,
      sent: 0,
    })
  }

  // ---- Notify --------------------------------------------------------------------

  if (!isEmailConfigured()) {
    // Ingestion already succeeded and the notices are stored, so this is not a failed run —
    // but it is worth surfacing rather than reporting a clean 200.
    console.error('Vacancy alerts not sent: RESEND_API_KEY is not set')
    return NextResponse.json({
      ok: true,
      discovered,
      translated,
      translationError,
      sent: 0,
      error: 'RESEND_API_KEY is not set',
    })
  }

  const { data: subscribers, error: subscriberError } = await supabase
    .from('vacancy_subscribers')
    .select('id, email, token, notified_through')
    .not('confirmed_at', 'is', null)
    .order('created_at', { ascending: true })

  if (subscriberError) {
    return NextResponse.json({ error: subscriberError.message, stage: 'subscribers' }, { status: 500 })
  }

  let sent = 0
  let failed = 0
  let upToDate = 0

  for (const subscriber of subscribers ?? []) {
    if (outOfTime()) break

    // Confirmation always sets the cursor, so a null here means a row written before this
    // column existed. Treating it as "nothing pending" is the safe reading — the wrong one
    // would mail them the whole mirror.
    if (!subscriber.notified_through) {
      await supabase
        .from('vacancy_subscribers')
        .update({ notified_through: new Date().toISOString() })
        .eq('id', subscriber.id)
      upToDate += 1
      continue
    }

    const { data: pending, error: pendingError } = await supabase
      .from('psc_notices')
      .select('title, title_en, upload_date, upload_date_bs, file_url, discovered_at')
      .gt('discovered_at', subscriber.notified_through)
      // Tiebroken for the same reason the public listing is: one run's rows all share a
      // `discovered_at`, so without these the digest would list a batch in arbitrary order.
      // The cursor below is unaffected — it reads the last row's timestamp, and every row
      // in a tied group carries the same one.
      .order('discovered_at', { ascending: true })
      .order('upload_date', { ascending: true, nullsFirst: true })
      .order('psc_id', { ascending: true })
      .limit(MAX_NOTICES_PER_ALERT)

    if (pendingError) {
      console.error(`Could not read pending notices for ${subscriber.id}: ${pendingError.message}`)
      failed += 1
      continue
    }

    if (!pending || pending.length === 0) {
      upToDate += 1
      continue
    }

    await pace()

    const items: VacancyAlertNotice[] = pending.map((notice) => ({
      title: notice.title,
      // Null until the translation queue reaches it; the template simply omits the line.
      titleEn: notice.title_en,
      date: displayNoticeDate(notice.upload_date_bs, notice.upload_date),
      fileUrl: notice.file_url,
    }))

    const { subject, text, html } = vacancyAlertEmail(
      items,
      `${siteUrl}/vacancies/unsubscribe?token=${subscriber.token}`
    )
    const result = await sendEmail({ to: subscriber.email, subject, text, html })

    if (!result.ok) {
      // Cursor left where it is on purpose, so the next run retries this address with the
      // same set of notices.
      failed += 1
      console.error(`Vacancy alert failed for subscriber ${subscriber.id}: ${result.error}`)
      continue
    }

    // Advanced to the newest notice actually included. When the batch was capped at
    // MAX_NOTICES_PER_ALERT this leaves the remainder pending, and the next run sends it —
    // which is why the cursor is the last item's discovered_at rather than now().
    await supabase
      .from('vacancy_subscribers')
      .update({ notified_through: pending[pending.length - 1].discovered_at })
      .eq('id', subscriber.id)

    sent += 1
  }

  // The cached readers hold for hours rather than expiring every minute, so a run that wrote
  // anything has to say so — otherwise a new notice would sit invisible until the cache
  // happened to lapse. Only on an actual write: an unchanged run invalidating the tag would
  // throw away a perfectly good cache every hour for nothing.
  if (discovered > 0 || translated > 0) {
    updateTag(tags.vacancyNotices)
  }

  return NextResponse.json({
    ok: true,
    discovered,
    translated,
    translationError,
    subscribers: subscribers?.length ?? 0,
    sent,
    failed,
    upToDate,
    // Truthy when the budget ran out with addresses still to reach. Their cursors are
    // untouched, so the next run continues from there.
    incomplete: outOfTime(),
  })
}
