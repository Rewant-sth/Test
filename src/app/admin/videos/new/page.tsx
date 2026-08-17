import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'

import { VideoForm } from '../video-form'
import { createVideo } from '../actions'

export default async function NewVideoPage() {
  await requireAdminPage()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New video</h1>
        <Link
          href="/admin/videos"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to videos
        </Link>
      </div>

      <p className="max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
        The first five by order appear on the landing page, and the first of those gets the
        large card. Anything beyond five is kept here but not shown.
      </p>

      <VideoForm action={createVideo} submitLabel="Add video" />
    </div>
  )
}
