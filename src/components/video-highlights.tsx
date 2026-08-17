import Image from 'next/image'
import { ArrowUpRight, Play } from 'lucide-react'

import { getFeaturedVideos } from '@/lib/queries/videos'
import { socialLinks } from '@/lib/seo'
import { secondaryButtonClass } from '@/lib/ui'

/**
 * The admin's shortlist of YouTube videos.
 *
 * Every card leaves for YouTube rather than embedding a player. Embedding five iframes would
 * load YouTube's player bundle five times on the landing page — the single most expensive
 * thing that could be put here — and set cookies for a third party before anyone has asked to
 * watch anything. A thumbnail and a play badge cost one image each and, when clicked, land on
 * the same video with comments, the channel, and everything else YouTube gives.
 *
 * Nothing renders until an admin adds a video, so the section simply does not exist on a site
 * with none.
 */
export async function VideoHighlights() {
  const videos = await getFeaturedVideos(5)
  if (videos.length === 0) return null

  // The first card is the wide one. A row of five equal tiles reads as a filmstrip and gives
  // the newest video no more weight than the oldest; leading with one makes the shortlist
  // look curated, which is what it is.
  const [lead, ...rest] = videos

  return (
    // No border and no flat fill, for the same reason the vacancy board above has neither: a
    // background with an edge puts a line across the page, and the eye finds it. A wide radial
    // glow that is fully transparent before it reaches any edge leaves nothing to find, so the
    // page background carries straight through from the board above into the roadmap below.
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_50%,rgba(200,20,50,0.05),transparent_70%)] dark:bg-[radial-gradient(ellipse_70%_55%_at_50%_50%,rgba(200,20,50,0.08),transparent_70%)]"
      />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-semibold text-zinc-950 sm:text-3xl dark:text-zinc-50">
              From our YouTube channel
            </h2>
          </div>
          <a
            href={socialLinks.youtube}
            target="_blank"
            rel="noopener noreferrer"
            className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
          >
            Explore
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </div>

        {/* The split layout only makes sense once there is something to put beside the lead.
            With a single video it left a third of the row empty, which reads as a column that
            failed to load rather than as a deliberate shape — so one video is simply a card,
            sized so it does not become a billboard at full width. */}
        {rest.length === 0 ? (
          <div className="max-w-3xl">
            <VideoCard video={lead} priority featured />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <VideoCard video={lead} priority featured />
            <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-1 lg:grid-cols-1">
              {rest.map((video) => (
                <li key={video.id}>
                  <VideoCard video={video} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

function VideoCard({
  video,
  featured = false,
  priority = false,
}: {
  video: Awaited<ReturnType<typeof getFeaturedVideos>>[number]
  featured?: boolean
  priority?: boolean
}) {
  // Already resolved to the best resolution this video has. Null when the URL is not a
  // recognised video link — a channel or playlist URL, say — and the card still works, it
  // just leads with a plain panel instead of a still.
  const thumbnail = video.thumbnail

  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group flex flex-col overflow-hidden rounded-xl border border-black/8 bg-white transition-shadow hover:shadow-lg focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none dark:border-white/14.5 dark:bg-zinc-900 ${
        featured ? 'lg:col-span-2' : ''
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
        {thumbnail && (
          <Image
            src={thumbnail}
            alt=""
            fill
            // The lead card is two of three columns in a max-w-6xl grid, so ~750px; the rest
            // are one column, ~380px. Understating these is the other half of a soft image,
            // because the browser picks its source from them.
            sizes={featured ? '(min-width: 1024px) 768px, 100vw' : '(min-width: 1024px) 384px, 50vw'}
            // Above the default 75: the source is already JPEG, and re-encoding a compressed
            // photo low compounds the artefacts rather than saving much.
            quality={85}
            priority={priority}
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        )}

        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-black/10 transition-colors group-hover:bg-black/20"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white/95 shadow-md transition-transform group-hover:scale-110">
            <Play className="size-5 translate-x-[1px] fill-accent text-accent" />
          </span>
        </span>
      </div>

      <div className="flex flex-col gap-1 p-4">
        <h3
          className={`line-clamp-2 font-medium text-zinc-950 group-hover:text-accent dark:text-zinc-50 ${
            featured ? 'text-lg' : 'text-sm'
          }`}
        >
          {video.title}
        </h3>
        {featured && video.description && (
          <p className="line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
            {video.description}
          </p>
        )}
      </div>
    </a>
  )
}
