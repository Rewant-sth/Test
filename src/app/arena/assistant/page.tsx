import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { cardClass, primaryButtonClass } from '@/lib/ui'

import { AssistantForm } from './assistant-form'

export const metadata: Metadata = {
  title: 'Assistant — Quiz Arena',
  description: 'Ask about anything you are stuck on while preparing.',
}

export default function AssistantPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Study assistant</h1>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">
          Stuck on a formula or a concept? Ask, and get the reasoning rather than just the answer.
        </p>
      </div>
      <Suspense fallback={<div className={`${cardClass} h-40 animate-pulse`} />}>
        <Body />
      </Suspense>
    </div>
  )
}

async function Body() {
  const profile = await getCurrentProfile()
  if (!profile) {
    return (
      <div className={`${cardClass} flex items-center gap-4`}>
        <Mascot pose="hint" size="lg" bob />
        <div className="flex flex-col items-start gap-3">
          <p className="text-zinc-600 dark:text-zinc-300">Sign in to ask the assistant.</p>
          <Link href="/login?next=/arena/assistant" className={primaryButtonClass}>Sign in</Link>
        </div>
      </div>
    )
  }

  return <AssistantForm />
}
