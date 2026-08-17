import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { toNepalDateTimeLocal } from '@/lib/events'
import { createClient } from '@/lib/supabase/server'

import { StreamForm } from '../../stream-form'
import { updateStream } from '../../actions'

export default async function EditStreamPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()

  const [{ data: stream }, { data: events }] = await Promise.all([
    supabase
      .from('streams')
      .select('id, title, description, url, starts_at, status, event_id')
      .eq('id', id)
      .maybeSingle(),
    // Not filtered by date here: an existing stream may already point at an event that has
    // since passed, and dropping it from the list would silently unset the link on save.
    supabase
      .from('events')
      .select('id, title')
      .neq('status', 'draft')
      .order('starts_at', { ascending: false })
      .limit(40),
  ])

  if (!stream) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit stream</h1>
        <Link
          href="/admin/streams"
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Back to streams
        </Link>
      </div>

      <StreamForm
        action={updateStream}
        events={events ?? []}
        values={{
          ...stream,
          // The form field is a local datetime; the column is an instant.
          starts_at_local: toNepalDateTimeLocal(stream.starts_at),
        }}
      />
    </div>
  )
}
