import Link from 'next/link'
import { CalendarDays, Eye, EyeOff, Mail, Star } from 'lucide-react'

import { StarToggle } from '@/components/events/star-toggle'
import { requireParticipantAccessPage } from '@/lib/auth'
import { formatEventWhen } from '@/lib/events'
import { createClient } from '@/lib/supabase/server'

import { toggleQuestionStar } from '../actions'

/**
 * Every starred question, across every event, newest first and grouped by event — the
 * "read it back later" half of starring. A static segment, so it takes precedence over
 * /admin/participants/[id] and no event id can collide with it.
 */
export default async function StarredQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ private?: string }>
}) {
  await requireParticipantAccessPage()

  // The same switch as the event page. This is the view most likely to be on a projector —
  // it is the list of questions being answered out loud — so it needs it most.
  const { private: privateParam } = await searchParams
  const hideDetails = privateParam === '1'

  const supabase = await createClient()
  const { data: stars } = await supabase
    .from('event_question_stars')
    .select(
      'registration_id, created_at, registration:event_registrations(full_name, email, note), event:events(id, title, starts_at, ends_at)'
    )
    .order('created_at', { ascending: false })
    .limit(200)

  // Grouped in memory rather than with a second round of queries: the list is bounded by
  // how many questions a person is willing to star, which is not a number that grows.
  const byEvent = new Map<
    string,
    { title: string; when: string; questions: NonNullable<typeof stars> }
  >()

  for (const star of stars ?? []) {
    if (!star.event || !star.registration) continue

    const group = byEvent.get(star.event.id)
    if (group) {
      group.questions.push(star)
    } else {
      byEvent.set(star.event.id, {
        title: star.event.title,
        when: formatEventWhen(star.event.starts_at, star.event.ends_at),
        questions: [star],
      })
    }
  }

  const groups = [...byEvent.entries()]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-zinc-950 dark:text-zinc-50">
            <Star className="h-5 w-5 fill-current text-amber-500" aria-hidden="true" />
            Starred questions
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            What the desk flagged as worth answering, newest first.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={hideDetails ? '/admin/participants/starred' : '/admin/participants/starred?private=1'}
            aria-pressed={hideDetails}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${
              hideDetails
                ? 'border-zinc-400 bg-zinc-900 text-zinc-50 dark:border-zinc-500 dark:bg-zinc-100 dark:text-zinc-900'
                : 'border-black/8 text-zinc-600 hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]'
            }`}
          >
            {hideDetails ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {hideDetails ? 'Details hidden' : 'Hide details'}
          </Link>
          <Link
            href="/admin/participants"
            className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            ← All events
          </Link>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          Nothing starred yet. Open an event and star a question to collect it here.
        </p>
      ) : (
        groups.map(([eventId, group]) => (
          <section key={eventId} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">
                <Link href={`/admin/participants/${eventId}?starred=1${hideDetails ? '&private=1' : ''}`} className="hover:underline">
                  {group.title}
                </Link>
              </h2>
              <span className="flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {group.when}
              </span>
            </div>

            <ul className="flex flex-col gap-2">
              {group.questions.map((star) => (
                <li
                  key={star.registration_id}
                  className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <p className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                    {star.registration!.note}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-600 dark:text-zinc-300">
                      <span className="font-medium">{star.registration!.full_name}</span>
                      {!hideDetails && star.registration!.email && (
                        <a
                          href={`mailto:${star.registration!.email}`}
                          className="flex items-center gap-1.5 break-all text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {star.registration!.email}
                        </a>
                      )}
                    </div>

                    <form action={toggleQuestionStar}>
                      <input type="hidden" name="registration_id" value={star.registration_id} />
                      <input type="hidden" name="starred" value="true" />
                      <StarToggle starred labels={{ on: 'Unstar', off: 'Removing…' }} />
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
