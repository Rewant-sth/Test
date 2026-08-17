import { Suspense } from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { nextQuestion } from '@/app/actions/quiz'
import { QuizRunner } from '@/components/quiz/quiz-runner'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Playing — Quiz Arena',
  // A live round is per-player and has no meaning to a search engine.
  robots: { index: false, follow: false },
}

export default function PlayPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<p className="text-zinc-500">Dealing the first question…</p>}>
        <Round params={params} />
      </Suspense>
    </div>
  )
}

async function Round({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params

  const supabase = await createClient()
  // RLS limits this to the caller's own sessions, so a guessed id resolves to nothing rather
  // than to somebody else's round.
  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('id, exam_category_id, exam_categories(slug)')
    .eq('id', sessionId)
    .maybeSingle()

  if (!session) redirect('/arena')

  const slug =
    (session.exam_categories as unknown as { slug: string } | null)?.slug ?? ''

  // Fetched on the server so the first question is in the HTML rather than appearing after a
  // client round trip — and so its clock starts when the page is built, not when React wakes.
  const first = await nextQuestion(sessionId)

  return <QuizRunner sessionId={sessionId} domainSlug={slug} initialQuestion={first} />
}
