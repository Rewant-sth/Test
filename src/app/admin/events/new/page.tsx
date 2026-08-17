import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { EventForm } from '../event-form'
import { createEvent } from '../actions'

export default async function NewEventPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const [{ data: categories }, { data: authors }] = await Promise.all([
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('authors').select('id, name').order('name'),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New event</h1>
        <Link href="/admin/events" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to events
        </Link>
      </div>
      <EventForm categories={categories ?? []} authors={authors ?? []} action={createEvent} />
    </div>
  )
}
