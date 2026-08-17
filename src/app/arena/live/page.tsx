import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Radio } from 'lucide-react'

import { createLiveRoom, joinLiveRoom } from '@/app/actions/live-quiz'
import { getCurrentProfile } from '@/lib/auth'
import { getQuizDomains } from '@/lib/queries/quiz'
import { cardClass, inputClass, labelClass, primaryButton, selectClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Live quiz',
  description: 'Join a live quiz room and answer alongside everyone else, question by question.',
}

export default function LivePage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <Link href="/arena" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Arena
        </Link>
        <h1 className="flex items-center gap-2 text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
          <Radio className="size-6 text-accent" aria-hidden="true" />
          Live quiz
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400">
          Everyone answers the same question at the same moment. Here — unlike the solo arena —
          speed counts, because the clock is genuinely the same for everybody.
        </p>
      </div>

      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <LiveEntry />
      </Suspense>
    </div>
  )
}

async function LiveEntry() {
  const [profile, domains] = await Promise.all([getCurrentProfile(), getQuizDomains()])

  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">Sign in to join a room.</p>
        <Link href="/login?next=/arena/live" className={primaryButton('lg')}>
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <>
      <form action={joinLiveRoom} className={`${cardClass} flex flex-col gap-3`}>
        <label htmlFor="code" className={labelClass}>
          Room code
        </label>
        <input
          id="code"
          name="code"
          required
          maxLength={6}
          autoComplete="off"
          placeholder="ABC123"
          // Uppercase and spaced out, because this is read off a screen or called across a room.
          className={`${inputClass} font-mono text-lg tracking-[0.3em] uppercase`}
        />
        <button type="submit" className={`${primaryButton('lg')} w-fit`}>
          Join
        </button>
      </form>

      {profile.role === 'admin' && (
        <form action={createLiveRoom} className={`${cardClass} flex flex-col gap-3`}>
          <p className="font-medium text-zinc-950 dark:text-zinc-50">Host a room</p>

          <div className="flex flex-col gap-1">
            <label htmlFor="title" className={labelClass}>Title</label>
            <input id="title" name="title" required defaultValue="Live quiz" className={inputClass} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="exam_category_id" className={labelClass}>Domain</label>
            <select id="exam_category_id" name="exam_category_id" required className={selectClass}>
              {domains.map((domain) => (
                <option key={domain.id} value={domain.id}>
                  {domain.name} ({domain.questionCount})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="count" className={labelClass}>Questions</label>
              <input id="count" name="count" type="number" min={1} max={50} defaultValue={10} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="seconds" className={labelClass}>Seconds each</label>
              <input id="seconds" name="seconds" type="number" min={10} max={180} defaultValue={30} className={inputClass} />
            </div>
          </div>

          <button type="submit" className={`${primaryButton('lg')} w-fit`}>
            Open room
          </button>
        </form>
      )}
    </>
  )
}
