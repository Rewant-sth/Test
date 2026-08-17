'use client'

import { useActionState, useEffect, useRef } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import { grantRoleByEmail, type TeamActionState } from './actions'
import { ROLE_OPTIONS } from './roles'

export function GrantRoleForm() {
  const [state, formAction] = useActionState<TeamActionState, FormData>(grantRoleByEmail, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state && 'success' in state) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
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
            placeholder="colleague@example.com"
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1 sm:w-52">
          <label htmlFor="grant-role" className={labelClass}>
            Role
          </label>
          <select id="grant-role" name="role" defaultValue="event_viewer" className={selectClass}>
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <SubmitButton pendingText="Granting…">Grant access</SubmitButton>
      </div>

      {state && 'error' in state && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state && 'success' in state && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {state.success}
        </p>
      )}
    </form>
  )
}
