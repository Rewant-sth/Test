import { CircleAlert, EyeOff, GraduationCap, Mail, MessageSquareText, Phone } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { StarToggle } from '@/components/events/star-toggle'
import { selectClass } from '@/lib/ui'
import type { Enums } from '@/lib/supabase/database.types'

import { removeRegistration, updateRegistration } from '@/app/admin/events/actions'
import { toggleQuestionStar } from '@/app/admin/participants/actions'

/**
 * The participant list, shared by the admin page that manages registrations and the
 * read-only console an event_viewer gets. `manage` is the only difference between them:
 * without it nothing here renders a form, which matches the database, where event_viewer
 * holds a SELECT policy and nothing else.
 *
 * Two layouts of the same data rather than one table that scrolls sideways. A desk
 * checking people in works off a phone, and a 880px-wide table on a 390px screen means
 * every row has to be dragged into view to be read.
 */

export type ParticipantRow = {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  college: string | null
  note: string | null
  attendance: Enums<'event_attendance'>
  payment_status: Enums<'event_payment_status'>
  confirmation_email_sent_at: string | null
  created_at: string
  profile: { display_name: string | null } | null
  is_starred: boolean
}

const ATTENDANCE_OPTIONS: { value: Enums<'event_attendance'>; label: string }[] = [
  { value: 'registered', label: 'Registered' },
  { value: 'attended', label: 'Attended' },
  { value: 'no_show', label: 'No show' },
]

const PAYMENT_OPTIONS: { value: Enums<'event_payment_status'>; label: string }[] = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
  { value: 'waived', label: 'Waived' },
]

const ATTENDANCE_PILL: Record<Enums<'event_attendance'>, string> = {
  registered: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  attended: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  no_show: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
}

const PAYMENT_PILL: Record<Enums<'event_payment_status'>, string> = {
  unpaid: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  waived: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

const LABEL: Record<string, string> = Object.fromEntries(
  [...ATTENDANCE_OPTIONS, ...PAYMENT_OPTIONS].map((o) => [o.value, o.label])
)

const rowDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function ParticipantList({
  registrations,
  eventId,
  slug,
  isPaidEvent,
  manage = false,
  canStar = false,
  hideDetails = false,
  emptyMessage = 'Nobody has registered yet.',
}: {
  registrations: ParticipantRow[]
  eventId: string
  /** Only needed for the remove form, which re-tags the event's public pages. */
  slug: string
  isPaidEvent: boolean
  manage?: boolean
  /**
   * Whether to offer the star control. The starred state itself rides on each row, joined
   * by event_participants() — one query for the page rather than a second read to find out
   * which of these fifty are starred.
   */
  canStar?: boolean
  /**
   * Drop every contact detail, keeping the name. For reading the list off a projector at
   * the event itself, where the room can see the screen and a column of phone numbers is
   * not theirs to read.
   */
  hideDetails?: boolean
  /** Reworded when a filter is what emptied the list, rather than the event being new. */
  emptyMessage?: string
}) {
  if (registrations.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
        {emptyMessage}
      </p>
    )
  }

  return (
    <>
      {/* One row per participant, at every width.
          This used to be two trees — a card list for mobile and a table for desktop, with
          CSS hiding one — which put every person into the payload twice and made it possible
          to click a control on the copy that was not on screen. `.stacked-table` in
          globals.css turns the cells into blocks below md instead, so the markup is a table
          where a table reads well and a stack of cards where it does not. */}
      <div className="overflow-x-auto">
        <table className="stacked-table w-full text-left text-sm">
          <thead>
            <tr className="border-b border-black/8 text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
              <th scope="col" className="py-2 pr-4 font-medium">
                Participant
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Contact
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Registered
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Status
              </th>
              {manage && (
                <th scope="col" className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {registrations.map((registration) => (
              <tr
                key={registration.id}
                className="border-b border-black/8 align-top dark:border-white/14.5"
              >
                <td className="py-3 pr-4">
                  <ParticipantName registration={registration} hideDetails={hideDetails} />
                  <ParticipantNote
                    note={registration.note}
                    registrationId={registration.id}
                    starred={registration.is_starred}
                    canStar={canStar}
                  />
                </td>
                <td className="py-3 pr-4">
                  <ContactLines registration={registration} hideDetails={hideDetails} />
                </td>
                <td className="py-3 pr-4 text-zinc-500 md:whitespace-nowrap dark:text-zinc-400">
                  {rowDateFormatter.format(new Date(registration.created_at))}
                </td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap items-start gap-1.5 md:flex-col">
                    <Pill className={ATTENDANCE_PILL[registration.attendance]}>
                      {LABEL[registration.attendance]}
                    </Pill>
                    {isPaidEvent && (
                      <Pill className={PAYMENT_PILL[registration.payment_status]}>
                        {LABEL[registration.payment_status]}
                      </Pill>
                    )}
                    <ConfirmationPill sentAt={registration.confirmation_email_sent_at} />
                  </div>
                </td>
                {manage && (
                  <td className="py-3">
                    <ManageControls
                      registration={registration}
                      eventId={eventId}
                      slug={slug}
                      isPaidEvent={isPaidEvent}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function ParticipantName({
  registration,
  hideDetails = false,
}: {
  registration: ParticipantRow
  hideDetails?: boolean
}) {
  const accountName = registration.profile?.display_name

  return (
    <div className="min-w-0">
      <span className="font-medium text-zinc-950 dark:text-zinc-50">{registration.full_name}</span>
      {!hideDetails && accountName && accountName !== registration.full_name && (
        <span className="block text-sm text-zinc-400">account: {accountName}</span>
      )}
    </div>
  )
}

/**
 * Contact details are links rather than text: on the phone a desk is holding, tapping the
 * number is the whole reason it is on screen.
 */
function ContactLines({
  registration,
  hideDetails = false,
}: {
  registration: ParticipantRow
  hideDetails?: boolean
}) {
  if (hideDetails) {
    return (
      <span className="flex items-center gap-1.5 text-sm text-zinc-400">
        <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Hidden
      </span>
    )
  }

  return (
    <div className="flex flex-col gap-1 text-sm text-zinc-500 dark:text-zinc-400">
      {registration.email && (
        <a
          href={`mailto:${registration.email}`}
          className="flex items-center gap-1.5 break-all hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {registration.email}
        </a>
      )}
      {registration.phone && (
        <a
          href={`tel:${registration.phone}`}
          className="flex items-center gap-1.5 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {registration.phone}
        </a>
      )}
      {registration.college && (
        <span className="flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {registration.college}
        </span>
      )}
      {!registration.email && !registration.phone && !registration.college && (
        <span className="text-zinc-400">—</span>
      )}
    </div>
  )
}

/**
 * What the participant typed when registering — usually a question about the event, which
 * is why it is the thing that can be starred. Rows with nothing written carry no control:
 * there is no question there to answer live.
 */
function ParticipantNote({
  note,
  registrationId,
  starred = false,
  canStar = false,
}: {
  note: string | null
  registrationId: string
  starred?: boolean
  canStar?: boolean
}) {
  if (!note) return null

  return (
    <div
      className={`mt-2 flex max-w-prose flex-col gap-1.5 rounded-lg p-2 text-sm ${
        starred
          ? 'bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900'
          : 'bg-black/[.03] dark:bg-white/[.04]'
      }`}
    >
      <p className="flex gap-1.5 whitespace-pre-wrap text-zinc-600 dark:text-zinc-300">
        <MessageSquareText
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400"
          aria-hidden="true"
        />
        {note}
      </p>

      {canStar && (
        <form action={toggleQuestionStar} className="self-start">
          <input type="hidden" name="registration_id" value={registrationId} />
          <input type="hidden" name="starred" value={String(starred)} />
          <StarToggle starred={starred} />
        </form>
      )}
    </div>
  )
}

/**
 * Only shown when the confirmation is still outstanding. A stamped row is the normal case
 * and needs no badge; an unstamped one means the nightly sweep has not caught up yet, and
 * whoever is staffing the event should know this person has no joining link.
 */
function ConfirmationPill({ sentAt }: { sentAt: string | null }) {
  if (sentAt) return null

  return (
    <Pill className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      <CircleAlert className="h-3 w-3" aria-hidden="true" />
      Confirmation pending
    </Pill>
  )
}

function Pill({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
    >
      {children}
    </span>
  )
}

function ManageControls({
  registration,
  eventId,
  slug,
  isPaidEvent,
  stacked = false,
}: {
  registration: ParticipantRow
  eventId: string
  slug: string
  isPaidEvent: boolean
  /** Full-width controls for the mobile card; inline ones for the table cell. */
  stacked?: boolean
}) {
  return (
    <div
      className={
        stacked
          ? 'flex flex-col gap-2 border-t border-black/8 pt-3 dark:border-white/14.5'
          : 'flex flex-col items-end gap-2'
      }
    >
      {/* Auto-submitting selects would need client JS for one field each; an explicit Save
          keeps the whole page a plain server form. */}
      <form
        action={updateRegistration}
        className={stacked ? 'flex flex-col gap-2' : 'flex items-center gap-2'}
      >
        <input type="hidden" name="id" value={registration.id} />
        <input type="hidden" name="event_id" value={eventId} />
        <select
          name="attendance"
          defaultValue={registration.attendance}
          aria-label={`Attendance for ${registration.full_name}`}
          className={`${selectClass} ${stacked ? '' : 'w-auto py-1 text-sm'}`}
        >
          {ATTENDANCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {isPaidEvent && (
          <select
            name="payment_status"
            defaultValue={registration.payment_status}
            aria-label={`Payment status for ${registration.full_name}`}
            className={`${selectClass} ${stacked ? '' : 'w-auto py-1 text-sm'}`}
          >
            {PAYMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        <button
          type="submit"
          className={`rounded-full border border-black/8 font-medium transition-colors hover:bg-black/4 dark:border-white/14.5 dark:hover:bg-[#1a1a1a] ${
            stacked ? 'px-4 py-2 text-sm' : 'px-3 py-1 text-sm'
          }`}
        >
          Save
        </button>
      </form>

      <form action={removeRegistration} className={stacked ? 'w-full' : ''}>
        <input type="hidden" name="id" value={registration.id} />
        <input type="hidden" name="event_id" value={eventId} />
        <input type="hidden" name="slug" value={slug} />
        <ConfirmDeleteButton
          confirmMessage={`Remove ${registration.full_name} from this event?`}
        >
          Remove
        </ConfirmDeleteButton>
      </form>
    </div>
  )
}
