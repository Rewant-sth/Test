import type { Enums } from '@/lib/supabase/database.types'

export type StreamStatus = Enums<'stream_status'>

export type StreamSummary = {
  id: string
  title: string
  description: string | null
  url: string
  starts_at: string
  status: StreamStatus
  /** The event this stream is of, when it is of one. */
  event_id: string | null
}

/**
 * The YouTube video id inside whatever the admin pasted.
 *
 * Parsed here rather than stored as an id, because an admin should be able to paste the
 * thing in their address bar — a watch link, a share link, a live link — without knowing
 * what part of it we want. Anything unrecognised returns null and the UI falls back to a
 * plain link out, which is the honest behaviour for a channel URL or a shortened one.
 */
export function youtubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim())
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      return parsed.pathname.slice(1).split('/')[0] || null
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const v = parsed.searchParams.get('v')
      if (v) return v

      // /live/<id>, /embed/<id> and /shorts/<id> all carry it as the second segment.
      const [segment, id] = parsed.pathname.split('/').filter(Boolean)
      if (id && ['live', 'embed', 'shorts', 'v'].includes(segment)) return id
    }

    return null
  } catch {
    return null
  }
}

/**
 * Thumbnail variants, and why the choice matters more than it looks.
 *
 * `hqdefault` is 480x360 — four-by-three, so a widescreen video comes back letterboxed with
 * black bars baked in. Rendered into a 16:9 box with object-cover those bars get cropped,
 * which leaves about 480x270 of actual picture to stretch across a card that is 750px wide
 * and twice that on a retina screen. That is the blur.
 *
 * `maxresdefault` is 1280x720 and genuinely 16:9, but YouTube only generates it for uploads
 * of 720p or better, so it 404s on older or low-resolution videos. Hence the probe in
 * resolveYoutubeThumbnail() rather than just switching the default and hoping.
 */
const THUMBNAIL_VARIANTS = {
  /** 1280x720, true 16:9. Not generated for every video. */
  max: 'maxresdefault',
  /** 480x360, 4:3 with letterboxing. Always exists — the safe fallback. */
  standard: 'hqdefault',
} as const

export function youtubeThumbnail(
  url: string,
  variant: keyof typeof THUMBNAIL_VARIANTS = 'standard'
): string | null {
  const id = youtubeVideoId(url)
  return id ? `https://i.ytimg.com/vi/${id}/${THUMBNAIL_VARIANTS[variant]}.jpg` : null
}

/**
 * The best thumbnail a video actually has.
 *
 * Asks YouTube whether the high-resolution one exists rather than guessing, because guessing
 * wrong in either direction is visible: assume it exists and an old video renders a broken
 * image, assume it does not and every modern video stays blurry.
 *
 * Meant to be called from inside a cached scope — the answer never changes for a given video,
 * so this should run once per cache fill, not once per render. Any failure falls back to the
 * variant that always exists, so a YouTube outage costs sharpness and never the page.
 */
export async function resolveYoutubeThumbnail(url: string): Promise<string | null> {
  const best = youtubeThumbnail(url, 'max')
  const fallback = youtubeThumbnail(url, 'standard')
  if (!best) return null

  try {
    const response = await fetch(best, {
      method: 'HEAD',
      signal: AbortSignal.timeout(3000),
    })
    return response.ok ? best : fallback
  } catch {
    return fallback
  }
}

export type Remaining = { days: number; hours: number; minutes: number; seconds: number }

/**
 * How long until an instant, as whole units.
 *
 * A pure function of "now" so the countdown can be reasoned about and so the caller decides
 * which clock to read — the component passes the browser's, and never the server's, because
 * a clock that differs between the two is what React tears the subtree down over.
 */
export function timeRemaining(startsAt: string, now: number = Date.now()): Remaining {
  const total = Math.max(0, new Date(startsAt).getTime() - now)
  const seconds = Math.floor(total / 1000)

  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  }
}
