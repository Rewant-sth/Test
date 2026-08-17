'use client'

import { useActionState, useEffect, useRef } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass } from '@/lib/ui'

import { grantRoadmapAccess, type ActionState } from './actions'

export function GrantAccessForm({ roadmapId }: { roadmapId: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(grantRoadmapAccess, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state === null) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="roadmap_id" value={roadmapId} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="grant-email" className={labelClass}>
            Email address
          </label>
          <input
            id="grant-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder="who paid?"
            className={inputClass}
          />
        </div>

        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="grant-note" className={labelClass}>
            Note
          </label>
          <input
            id="grant-note"
            name="note"
            maxLength={300}
            placeholder="eSewa ref, receipt number…"
            className={inputClass}
          />
        </div>

        <SubmitButton pendingText="Granting…">Grant access</SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
