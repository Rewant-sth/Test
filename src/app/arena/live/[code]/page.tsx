import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getLiveState } from '@/app/actions/live-quiz'
import { LiveRoom } from '@/components/quiz/live-room'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButton } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Live room',
  // A room is transient and only means anything to the people in it.
  robots: { index: false, follow: false },
}

export default function LiveRoomPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<p className="text-zinc-500">Joining…</p>}>
        <Room params={params} />
      </Suspense>
    </div>
  )
}

async function Room({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const profile = await getCurrentProfile()

  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">Sign in to join this room.</p>
        <Link href={`/login?next=/arena/live/${code}`} className={primaryButton('lg')}>
          Sign in
        </Link>
      </div>
    )
  }

  const supabase = await createClient()
  const { data: room } = await supabase
    .from('live_quizzes')
    .select('id')
    .eq('code', code.toUpperCase())
    .maybeSingle()

  if (!room) redirect('/arena/live?error=missing')

  // Joining here rather than on the join form too, so arriving by a shared link works the
  // same as typing the code — a link is how most people will actually get in.
  await supabase.rpc('live_join', { p_code: code.toUpperCase() })

  const state = await getLiveState(room.id)
  if (!state) redirect('/arena/live?error=missing')

  return <LiveRoom quizId={room.id} initialState={state} />
}
