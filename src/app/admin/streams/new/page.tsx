import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { StreamForm } from '../stream-form'
import { createStream } from '../actions'

export default async function NewStreamPage() {
  await requireAdminPage()

  // Only events still ahead: a stream of something that already happened is not a thing
  // anybody is scheduling.
  const supabase = await createClient()
  const { data: events } = await supabase
    .from('events')
    .select('id, title')
    .neq('status', 'draft')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
    .limit(20)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New stream</h1>
        <Link
          href="/admin/streams"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to streams
        </Link>
      </div>

      <p className="max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
        Scheduled streams count down on the landing page. The soonest one wins, so if two are
        scheduled the earlier is the one visitors see.
      </p>

      <StreamForm action={createStream} events={events ?? []} submitLabel="Create stream" />
    </div>
  )
}
