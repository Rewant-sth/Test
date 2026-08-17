import Image from 'next/image'
import Link from 'next/link'
import { ExternalLink, Pencil } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { youtubeThumbnail } from '@/lib/streams'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

import { deleteVideo } from './actions'

/** Matches getFeaturedVideos() — anything past this is stored but not on the landing page. */
const SHOWN_ON_LANDING = 5

export default async function AdminVideosPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: videos } = await supabase
    .from('videos')
    .select('id, title, url, position')
    // The same order the landing page uses, so this list is a preview of it rather than a
    // different arrangement of the same rows.
    .order('position', { ascending: true })
    .order('created_at', { ascending: false })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Videos</h1>
        <Link href="/admin/videos/new" className={primaryButtonClass}>
          Add video
        </Link>
      </div>

      <p className="max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
        The first {SHOWN_ON_LANDING} appear on the landing page, largest first. Reorder with
        the number on each row.
      </p>

      {!videos || videos.length === 0 ? (
        <div className={`${cardClass} text-center`}>
          <p className="text-zinc-500 dark:text-zinc-400">
            No videos yet. Add one and it appears on the landing page.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {videos.map((video, index) => {
            const thumbnail = youtubeThumbnail(video.url)
            const onLanding = index < SHOWN_ON_LANDING

            return (
              <li key={video.id} className={`${cardClass} flex items-center gap-4 p-3`}>
                <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-zinc-200 dark:bg-zinc-800">
                  {thumbnail && (
                    <Image src={thumbnail} alt="" fill sizes="112px" className="object-cover" />
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-medium text-zinc-950 dark:text-zinc-50">
                    {video.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Order {video.position}</span>
                    {/* Said plainly, so nobody has to count rows to work out why the sixth
                        video never showed up. */}
                    <span
                      className={
                        onLanding
                          ? 'rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'rounded-full bg-zinc-200 px-2 py-0.5 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }
                    >
                      {onLanding ? 'On landing page' : 'Not shown'}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${video.title} on YouTube`}
                    className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
                  >
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                  <Link
                    href={`/admin/videos/${video.id}/edit`}
                    aria-label={`Edit ${video.title}`}
                    className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Link>
                  <form action={deleteVideo}>
                    <input type="hidden" name="id" value={video.id} />
                    <ConfirmDeleteButton confirmMessage={`Delete "${video.title}"? This cannot be undone.`} />
                  </form>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
