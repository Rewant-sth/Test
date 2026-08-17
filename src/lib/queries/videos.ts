import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'
import { resolveYoutubeThumbnail } from '@/lib/streams'

const VIDEO_FIELDS = 'id, title, description, url, position'

export type VideoSummary = {
  id: string
  title: string
  description: string | null
  url: string
  position: number
  /** Resolved to the highest resolution this video actually has. Null if the URL is not a video. */
  thumbnail: string | null
}

/**
 * The videos an admin has chosen for the landing page.
 *
 * `position` ascending with `created_at` breaking ties, so an admin who numbers nothing gets
 * newest-first and an admin who wants a particular video at the top only has to number that
 * one. The limit is applied here rather than in the component because it is the whole point
 * of the query — the landing page shows a shortlist, and everything else lives on YouTube.
 *
 * `cacheLife('days')` with `updateTag(tags.videos)` in the admin actions, the same shape the
 * rest of the admin-managed content uses: this changes when somebody changes it, so there is
 * nothing to be gained by expiring on a timer.
 */
export async function getFeaturedVideos(limit = 5): Promise<VideoSummary[]> {
  'use cache'
  cacheLife('days')
  cacheTag(tags.videos)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('videos')
    .select(VIDEO_FIELDS)
    .order('position', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(limit)

  const videos = data ?? []

  // In parallel, and only ever five of them: this is one round trip's worth of latency on a
  // cache fill that then stands for days, in exchange for a thumbnail that is not upscaled
  // three times over.
  return Promise.all(
    videos.map(async (video) => ({
      ...video,
      thumbnail: await resolveYoutubeThumbnail(video.url),
    }))
  ) as Promise<VideoSummary[]>
}
