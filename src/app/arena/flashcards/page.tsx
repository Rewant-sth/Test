import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { FlashcardReview, type DueCard } from '@/components/quiz/flashcard-review'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButton } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Flashcards — Quiz Arena',
  robots: { index: false, follow: false },
}

export default function FlashcardsPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <Link href="/arena" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Arena
        </Link>
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Flashcards</h1>
        <p className="text-zinc-500 dark:text-zinc-400">
          Try to recall the answer before revealing it — the effort of retrieving is what makes
          it stick.
        </p>
      </div>
      <Suspense fallback={<p className="text-zinc-500">Loading your deck…</p>}>
        <Deck />
      </Suspense>
    </div>
  )
}

async function Deck() {
  const profile = await getCurrentProfile()

  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">
          Sign in to review the cards you have saved.
        </p>
        <Link href="/login?next=/arena/flashcards" className={primaryButton('lg')}>
          Sign in
        </Link>
      </div>
    )
  }

  // Through the RPC rather than a table read: quiz_questions is closed to ordinary users, and
  // this is the controlled path that returns only the questions this person saved.
  const supabase = await createClient()
  const { data } = await supabase.rpc('flashcard_due', { p_limit: 30 })

  const cards: DueCard[] = (data ?? []).map((row) => ({
    cardId: row.card_id,
    stem: row.stem,
    options: row.options,
    correctIndex: row.correct_index,
    explanation: row.explanation,
    hint: row.hint,
    reps: row.reps,
    intervalDays: row.interval_days,
    ease: row.ease,
  }))

  return <FlashcardReview cards={cards} />
}
