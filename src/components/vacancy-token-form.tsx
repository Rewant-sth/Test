'use client'

import { useActionState } from 'react'
import Link from 'next/link'

import type { TokenActionState } from '@/app/actions/vacancy-alerts'
import { primaryButton, secondaryButtonClass } from '@/lib/ui'

const INITIAL_STATE: TokenActionState = { status: 'idle' }

/**
 * The button behind an emailed confirm or unsubscribe link.
 *
 * It is a form rather than the link doing the work directly because mail clients prefetch
 * links — see the note on the actions themselves. That one extra click is the whole
 * defence against a spam filter subscribing or unsubscribing someone on their behalf.
 */
export function VacancyTokenForm({
  action,
  token,
  submitLabel,
  pendingLabel,
  doneTitle,
  doneBody,
}: {
  action: (state: TokenActionState, formData: FormData) => Promise<TokenActionState>
  token: string
  submitLabel: string
  pendingLabel: string
  doneTitle: string
  doneBody: string
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE)

  if (state.status === 'done') {
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">{doneTitle}</h2>
          <p className="text-zinc-600 dark:text-zinc-400">{doneBody}</p>
        </div>
        <Link href="/vacancies" className={secondaryButtonClass}>
          Browse vacancy notices
        </Link>
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-4">
      <input type="hidden" name="token" value={token} />
      <button type="submit" disabled={pending} className={primaryButton('xl')}>
        {pending ? pendingLabel : submitLabel}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
