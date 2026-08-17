/**
 * One loader for the two pages that show an event's participants: the admin registrations
 * page and the read-only console. Both need the same reads in the same shape, and a column
 * that drifts between them is a column somebody stops seeing.
 *
 * The participant page comes from event_participants(), a SECURITY INVOKER function, so RLS
 * decides what comes back exactly as it did when this queried the table directly — staff
 * see the event, a participant sees only their own row. The search, the starred filter, the
 * page slice, the star flag and the stat counts all come back from that one call: at 178
 * registrations, loading every row to filter and count them in JavaScript was 1.6 MB of HTML
 * per render, and every star click paid for it again.
 *
 * No authorisation happens here; each page runs its own guard before calling this.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

import type { FeedbackRow } from '@/components/events/feedback-list'
import type { ParticipantRow } from '@/components/events/participant-list'
import { getDeskEvent } from '@/lib/queries/events'
import type { Database } from '@/lib/supabase/database.types'

const EVENT_FIELDS =
  'id, slug, title, starts_at, ends_at, venue, is_online, status, capacity, registration_count, feedback_count, rating_sum, price'

const FEEDBACK_FIELDS = 'id, rating, comment, is_hidden, created_at, author:profiles(display_name)'

/** Rows per page. Large enough that a small event never paginates at all. */
export const PARTICIPANTS_PER_PAGE = 50

export type DeskEvent = {
  id: string
  slug: string
  title: string
  starts_at: string
  ends_at: string | null
  venue: string | null
  is_online: boolean
  status: Database['public']['Enums']['event_status']
  capacity: number | null
  registration_count: number
  feedback_count: number
  rating_sum: number
  price: number | null
}

/** The counts the stat tiles read, over whatever the current filter matched. */
export type ParticipantCounts = {
  total: number
  attended: number
  noShow: number
  unpaid: number
  mailPending: number
}

export type EventDesk = {
  event: DeskEvent
  registrations: ParticipantRow[]
  reviews: FeedbackRow[]
  counts: ParticipantCounts
  /** Stars across the whole event, which is what the filter chip counts. */
  starredTotal: number
  page: number
  totalPages: number
}

export async function loadEventDesk(
  supabase: SupabaseClient<Database>,
  eventId: string,
  options: {
    /** Free-text filter over the participants; leaves the reviews alone. */
    query?: string
    starredOnly?: boolean
    page?: number
  } = {}
): Promise<EventDesk | null> {
  const page = Math.max(1, Math.trunc(options.page ?? 1))

  // Cached first: the event row is public data, identical for every viewer, and reading it
  // from the cache is what keeps the page heading in the prerendered shell. A draft is not
  // visible to the anon client behind that cache, so it falls through to the session client,
  // where an admin's RLS applies.
  const event =
    (await getDeskEvent(eventId)) ??
    (await supabase.from('events').select(EVENT_FIELDS).eq('id', eventId).maybeSingle()).data

  if (!event) return null

  const [{ data: rows }, { data: reviews }, { data: starredTotal }] = await Promise.all([
    supabase.rpc('event_participants', {
      p_event_id: eventId,
      p_query: options.query?.trim() || undefined,
      p_starred_only: options.starredOnly ?? false,
      p_limit: PARTICIPANTS_PER_PAGE,
      p_offset: (page - 1) * PARTICIPANTS_PER_PAGE,
    }),
    supabase
      .from('event_feedback')
      .select(FEEDBACK_FIELDS)
      .eq('event_id', eventId)
      .order('created_at', { ascending: false }),
    supabase.rpc('event_starred_count', { p_event_id: eventId }),
  ])

  // Every row carries the same window-aggregate totals, so the first one answers for all of
  // them. An empty page means the filter matched nothing, which is a total of zero.
  const first = rows?.[0]
  const counts: ParticipantCounts = {
    total: first?.total_count ?? 0,
    attended: first?.attended_count ?? 0,
    noShow: first?.no_show_count ?? 0,
    unpaid: first?.unpaid_count ?? 0,
    mailPending: first?.mail_pending_count ?? 0,
  }

  return {
    event,
    registrations: (rows ?? []).map((row) => ({
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      college: row.college,
      note: row.note,
      attendance: row.attendance,
      payment_status: row.payment_status,
      confirmation_email_sent_at: row.confirmation_email_sent_at,
      created_at: row.created_at,
      // Flattened from the join the function already did, so the component keeps the shape
      // it had when this was a PostgREST embed.
      profile: row.display_name === null ? null : { display_name: row.display_name },
      is_starred: row.is_starred,
    })),
    reviews: reviews ?? [],
    counts,
    starredTotal: starredTotal ?? 0,
    page,
    totalPages: Math.max(1, Math.ceil(counts.total / PARTICIPANTS_PER_PAGE)),
  }
}
