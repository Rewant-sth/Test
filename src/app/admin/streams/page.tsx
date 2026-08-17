import Link from 'next/link'
import { ExternalLink, Pencil } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { formatEventWhen } from '@/lib/events'
import { youtubeVideoId } from '@/lib/streams'
import { createClient } from '@/lib/supabase/server'
import { secondaryButtonClass } from '@/lib/ui'

import { deleteStream, setStreamStatus } from './actions'

const STATUS_PILL: Record<string, string> = {
  scheduled: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  live: 'bg-red-600 text-white',
  ended: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  cancelled: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
}

/** The one-click changes that get made while a stream is starting or finishing. */
const QUICK_STATUS: Record<string, { next: string; label: string }[]> = {
  scheduled: [
    { next: 'live', label: 'Go live' },
    { next: 'cancelled', label: 'Cancel' },
  ],
  live: [{ next: 'ended', label: 'End' }],
  ended: [{ next: 'scheduled', label: 'Reschedule' }],
  cancelled: [{ next: 'scheduled', label: 'Reinstate' }],
}

export default async function AdminStreamsPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: streams } = await supabase
    .from('streams')
    .select('id, title, url, starts_at, status')
    .order('starts_at', { ascending: false })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Live streams</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            The soonest scheduled or live stream counts down on the landing page.
          </p>
        </div>
        <Link href="/admin/streams/new" className={secondaryButtonClass}>
          + New stream
        </Link>
      </div>

      {(streams ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          No streams yet. Add one and it will appear on the landing page with a countdown.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(streams ?? []).map((stream) => (
            <li
              key={stream.id}
              className="flex flex-col gap-3 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/14.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-zinc-950 dark:text-zinc-50">
                    {stream.title}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_PILL[stream.status]}`}
                  >
                    {stream.status}
                  </span>
                  {!youtubeVideoId(stream.url) && (
                    <span className="text-xs text-amber-600 dark:text-amber-400">
                      no video id — no thumbnail
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {formatEventWhen(stream.starts_at, null)}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                {(QUICK_STATUS[stream.status] ?? []).map((action) => (
                  <form key={action.next} action={setStreamStatus}>
                    <input type="hidden" name="id" value={stream.id} />
                    <input type="hidden" name="status" value={action.next} />
                    <button
                      type="submit"
                      className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                    >
                      {action.label}
                    </button>
                  </form>
                ))}
                <a
                  href={stream.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open
                </a>
                <Link
                  href={`/admin/streams/${stream.id}/edit`}
                  className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Link>
                <form action={deleteStream}>
                  <input type="hidden" name="id" value={stream.id} />
                  <ConfirmDeleteButton confirmMessage={`Delete “${stream.title}”?`}>
                    Delete
                  </ConfirmDeleteButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
