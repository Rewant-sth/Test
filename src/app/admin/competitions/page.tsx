import { Suspense } from 'react'
import Link from 'next/link'
import { ExternalLink, Radio, Trophy } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

import { createCompetition, deleteCompetition, endCompetition } from './actions'
import { SourcePicker } from './source-picker'

const STATUS_PILL: Record<string, string> = {
  lobby: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  running: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  ended: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
}

/** Kathmandu, because that is where the competition is happening. */
function whenLabel(iso: string | null): string {
  if (!iso) return 'now'
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Asia/Kathmandu',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function CompetitionsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Competitions</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Live rooms: schedule one, watch it run, and read the results afterwards.
        </p>
      </div>

      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <Body />
      </Suspense>
    </div>
  )
}

/**
 * The competition desk.
 *
 * The live quiz engine already existed and was complete; what it had no surface for was
 * *running an event*. A room could be created and played, but nothing listed the rooms, so one
 * that got stranded in `running` — a host closing their laptop mid-question — stayed that way
 * forever, an ended room's results were reachable only by whoever still had the URL, and a
 * competition could not be announced before it started, because creating the room started it.
 *
 * Everything here is the answer to one of those: a list, an end button, results in place, and
 * a scheduled start.
 */
async function Body() {
  await requireAdminPage()

  const supabase = await createClient()
  const [{ data: rooms }, { data: domains }, { data: subjects }] = await Promise.all([
    supabase.rpc('admin_live_rooms', { p_limit: 50 }),
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
  ])

  const list = rooms ?? []
  const live = list.filter((room) => room.status === 'running').length
  const upcoming = list.filter((room) => room.status === 'lobby').length

  return (
    <>
      <form action={createCompetition} className={`${cardClass} flex flex-col gap-4`}>
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">New competition</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-zinc-600 dark:text-zinc-300">Title</span>
            <input
              name="title"
              required
              maxLength={80}
              placeholder="Friday night Civil Engineering"
              className="rounded-md border border-black/8 px-3 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950"
            />
          </label>

          <SourcePicker domains={domains ?? []} subjects={subjects ?? []} />

          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-zinc-600 dark:text-zinc-300">Questions</span>
            <input
              name="count"
              type="number"
              min={3}
              max={50}
              defaultValue={10}
              className="rounded-md border border-black/8 px-3 py-2.5 text-base tabular-nums dark:border-white/14.5 dark:bg-zinc-950"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-zinc-600 dark:text-zinc-300">Seconds per question</span>
            <input
              name="seconds"
              type="number"
              min={5}
              max={180}
              defaultValue={30}
              className="rounded-md border border-black/8 px-3 py-2.5 text-base tabular-nums dark:border-white/14.5 dark:bg-zinc-950"
            />
          </label>

          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-sm text-zinc-600 dark:text-zinc-300">
              Starts at <span className="text-zinc-400">— leave empty to open it now</span>
            </span>
            <input
              name="starts_at"
              type="datetime-local"
              className="rounded-md border border-black/8 px-3 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950"
            />
            {/* Said out loud because a scheduling field with an ambiguous zone is a field that
                books things for the wrong hour. */}
            <span className="text-xs text-zinc-400">Kathmandu time.</span>
          </label>
        </div>

        <button type="submit" className={`${primaryButtonClass} w-fit`}>
          Create room
        </button>
      </form>

      <div className="flex items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1.5">
          <Radio className={`size-4 ${live > 0 ? 'text-emerald-500' : 'text-zinc-400'}`} aria-hidden="true" />
          {live} running
        </span>
        <span>·</span>
        <span>{upcoming} open or scheduled</span>
        <span>·</span>
        <span className="tabular-nums">{list.length} total</span>
      </div>

      {list.length === 0 ? (
        <div className={`${cardClass} text-center`}>
          <p className="text-zinc-500 dark:text-zinc-400">No competitions yet.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((room) => {
            const scheduled =
              room.status === 'lobby' && room.starts_at && new Date(room.starts_at) > new Date()

            return (
              <li key={room.id} className={`${cardClass} flex flex-col gap-3 p-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-zinc-950 dark:text-zinc-50">
                        {room.title}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_PILL[room.status]}`}>
                        {scheduled ? 'scheduled' : room.status}
                      </span>
                      {/* The code is the thing a host reads out loud, so it is set in a
                          monospace face where 0 and O cannot be confused. */}
                      <code className="rounded bg-black/8 px-2 py-0.5 font-mono text-sm tracking-widest dark:bg-white/10">
                        {room.code}
                      </code>
                    </div>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {room.category_name} · {room.question_count} questions ·{' '}
                      {room.seconds_per_question}s each · {scheduled ? 'starts' : 'created'}{' '}
                      {whenLabel(scheduled ? room.starts_at : room.created_at)} · host{' '}
                      {room.host_name}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/arena/live/${room.code}`}
                      className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
                    >
                      {room.status === 'ended' ? 'Results' : 'Host it'}
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </Link>
                    {room.status !== 'ended' && (
                      <form action={endCompetition}>
                        <input type="hidden" name="id" value={room.id} />
                        <button type="submit" className={secondaryButtonClass}>End</button>
                      </form>
                    )}
                    <form action={deleteCompetition}>
                      <input type="hidden" name="id" value={room.id} />
                      <ConfirmDeleteButton confirmMessage="Delete this room? Its scores and answers go too." />
                    </form>
                  </div>
                </div>

                {/* Whether it worked. A competition with forty joiners and six answers had a
                    problem worth knowing about, and only these two numbers side by side say so. */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="tabular-nums">
                    {room.participants} joined · {room.answers} answers
                  </span>
                  {room.top_name && (
                    <span className="flex items-center gap-1.5">
                      <Trophy className="size-3.5 text-amber-500" aria-hidden="true" />
                      {room.top_name}
                      <span className="tabular-nums">{room.top_score}</span>
                    </span>
                  )}
                  {room.status === 'running' && (
                    <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                      on question {room.current_index + 1} of {room.question_count}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
