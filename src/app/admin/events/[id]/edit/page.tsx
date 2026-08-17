import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink, Users } from 'lucide-react'

import { requireAdminPage } from '@/lib/auth'
import { toNepalDateTimeLocal } from '@/lib/events'
import { createClient } from '@/lib/supabase/server'

import { EventForm } from '../../event-form'
import { updateEvent } from '../../actions'

export default async function EditEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ created?: string }>
}) {
  await requireAdminPage()

  const { id } = await params
  const { created } = await searchParams
  const supabase = await createClient()

  const [{ data: event }, { data: categories }, { data: authors }] = await Promise.all([
    supabase.from('events').select('*').eq('id', id).maybeSingle(),
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('authors').select('id, name').order('name'),
  ])

  if (!event) {
    notFound()
  }

  const boundUpdate = updateEvent.bind(null, id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit event</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link
            href={`/admin/events/${id}/registrations`}
            className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            <Users className="h-3.5 w-3.5" />
            Participants ({event.registration_count})
          </Link>
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View
          </Link>
          <Link href="/admin/events" className="text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
            ← Back to events
          </Link>
        </div>
      </div>

      {created && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Event created. You can keep editing it below.
        </p>
      )}

      <EventForm
        categories={categories ?? []}
        authors={authors ?? []}
        action={boundUpdate}
        defaults={{
          title: event.title,
          slug: event.slug,
          summary: event.summary ?? '',
          description: event.description ?? '',
          posterUrl: event.poster_url ?? '',
          bannerUrl: event.banner_url ?? '',
          isOnline: event.is_online,
          venue: event.venue ?? '',
          onlineUrl: event.online_url ?? '',
          startsAt: toNepalDateTimeLocal(event.starts_at),
          endsAt: toNepalDateTimeLocal(event.ends_at),
          registrationOpensAt: toNepalDateTimeLocal(event.registration_opens_at),
          registrationClosesAt: toNepalDateTimeLocal(event.registration_closes_at),
          capacity: event.capacity?.toString() ?? '',
          price: event.price?.toString() ?? '',
          paymentInstructions: event.payment_instructions ?? '',
          examCategoryId: event.exam_category_id ?? '',
          hostAuthorId: event.host_author_id ?? '',
          status: event.status,
          isFeatured: event.is_featured,
        }}
      />
    </div>
  )
}
