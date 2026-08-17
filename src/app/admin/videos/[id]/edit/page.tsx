import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { VideoForm } from '../../video-form'
import { updateVideo } from '../../actions'

export default async function EditVideoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()
  const { data: video } = await supabase
    .from('videos')
    .select('id, title, description, url, position')
    .eq('id', id)
    .maybeSingle()

  if (!video) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit video</h1>
        <Link
          href="/admin/videos"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to videos
        </Link>
      </div>

      <VideoForm action={updateVideo} values={video} />
    </div>
  )
}
