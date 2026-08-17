import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { getEventPhase } from '@/lib/events'
import { createPublicClient } from '@/lib/supabase/public'

const LIST_FIELDS =
  'id, slug, title, summary, poster_url, venue, is_online, starts_at, ends_at, status, price, capacity, registration_count, feedback_count, rating_sum'

const FEATURED_FIELDS =
  'id, slug, title, summary, poster_url, banner_url, venue, is_online, starts_at, ends_at, status, price, capacity, registration_count, is_featured'

const DETAIL_FIELDS = '*, exam_category:exam_categories(name), host:authors(name, role, avatar_url)'

/**
 * Every event a visitor may see, newest first. Callers partition this into upcoming and
 * past themselves: that depends on the current time, which must not be baked into a cache
 * entry, so only the rows are cached and the clock is read per request.
 *
 * Drafts are excluded here rather than left to RLS: an admin browsing the public page
 * should see what a visitor sees. Cancelled events stay — people who registered for one
 * need to be able to find it.
 */
export async function getPublicEvents(limit: number) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.events)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('events')
    .select(LIST_FIELDS)
    .in('status', ['published', 'cancelled'])
    .order('starts_at', { ascending: false })
    .limit(limit)

  return data ?? []
}

/**
 * The event the landing strip highlights, or null while nothing is coming up.
 *
 * "Now" is read inside the cache rather than at request time, and that is the whole point:
 * deferring the clock with `connection()` turned this into a streamed hole above the hero,
 * and a hole with no reserved height shoves the entire page down the moment it lands — on
 * every client navigation back to `/`, not just the first paint. Pinning "now" to the same
 * hour as the rows themselves costs no accuracy the data ever had, and puts the strip back
 * in the prerendered shell. `getCurrentYear()` in queries/materials.ts reads the clock the
 * same way for the same reason.
 *
 * The trade is that an event finishing mid-hour can linger in the bar until the entry is
 * refreshed. `cacheLife('minutes')` tightens that without giving up the static shell.
 */
export async function getFeaturedEvent() {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.events)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('events')
    .select(FEATURED_FIELDS)
    .eq('status', 'published')
    .order('starts_at', { ascending: true })
    .limit(50)

  // The phase travels with the event rather than being recomputed by the bar. Reading the
  // clock is only legal in here; a Server Component that called getEventPhase() itself
  // would be asking for the current time while prerendering, which Next rejects outright.
  const now = new Date()

  // "Not finished yet", not "not started yet" — a multi-day event already underway is the
  // most urgent thing the page can show, and filtering on starts_at hid it. getEventPhase
  // already encodes that, including the fallback to starts_at when ends_at is null.
  const live = (data ?? [])
    .map((event) => ({ event, phase: getEventPhase(event, now) }))
    .filter(({ phase }) => phase !== 'past')

  // The admin's pick wins; without one the next event on the calendar takes the slot, so
  // the strip is never empty while something is coming up.
  return live.find(({ event }) => event.is_featured) ?? live[0] ?? null
}

/** A published or cancelled event. Drafts fall through to the session client. */
export async function getPublicEvent(slug: string) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.event(slug))

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('events')
    .select(DETAIL_FIELDS)
    .eq('slug', slug)
    .in('status', ['published', 'cancelled'])
    .maybeSingle()

  return data
}

/** Visible reviews for an event. Hidden ones are filtered by RLS for the anon role. */
export async function getEventReviews(eventId: string, slug: string) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.event(slug))

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('event_feedback')
    .select('id, rating, comment, created_at, is_hidden, user_id, author:profiles(display_name, avatar_url)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })

  return data ?? []
}

/** Slugs to prerender at build time. */
export async function getPublicEventSlugs() {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.events)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('events')
    .select('slug')
    .in('status', ['published', 'cancelled'])
    .order('starts_at', { ascending: false })

  return (data ?? []).map((row) => row.slug)
}

const DESK_FIELDS =
  'id, slug, title, starts_at, ends_at, venue, is_online, status, capacity, registration_count, feedback_count, rating_sum, price'

/**
 * The header an event's desk pages are built around — title, when, where, and the counters
 * the stat tiles sit next to.
 *
 * Cached and read by id rather than slug, because that is what the admin URLs carry. The
 * participants themselves cannot be cached — they are per-viewer under RLS — so caching this
 * is what lets the page ship a heading in the static shell while only the table streams.
 *
 * Tagged with `tags.events` rather than `tags.event(slug)`: the slug is not known until the
 * row is read, and the admin actions already call `updateTag(tags.events)` on every edit.
 *
 * Returns null for a draft, which the caller then reads through the session client — an
 * admin looking at a draft is exactly the case the anon client cannot serve.
 */
export async function getDeskEvent(id: string) {
  'use cache'
  cacheLife('hours')
  cacheTag(tags.events)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('events')
    .select(DESK_FIELDS)
    .eq('id', id)
    .in('status', ['published', 'cancelled'])
    .maybeSingle()

  return data
}
