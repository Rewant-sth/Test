import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'

const STREAM_FIELDS = 'id, title, description, url, starts_at, status, event_id'

/**
 * The stream worth putting on the landing page: the soonest one that has not finished.
 *
 * `cacheLife('minutes')` rather than hours, for the same reason the featured event uses a
 * short life — the moment a stream goes live is the moment the strip most needs to be
 * right, and an hour-old entry would still be counting down to something already running.
 * The countdown itself ticks in the browser, so the entry only has to carry the start time.
 */
export async function getNextStream() {
  'use cache'
  cacheLife('minutes')
  cacheTag(tags.streams)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('streams')
    .select(STREAM_FIELDS)
    .in('status', ['scheduled', 'live'])
    .order('starts_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  return data
}

/** Every stream, newest first — the admin listing. */
export async function getAllStreams() {
  'use cache'
  cacheLife('minutes')
  cacheTag(tags.streams)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('streams')
    .select(STREAM_FIELDS)
    .order('starts_at', { ascending: false })
    .limit(100)

  return data ?? []
}
