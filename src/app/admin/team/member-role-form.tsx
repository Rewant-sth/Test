'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { selectClass } from '@/lib/ui'

import { assignRole, type TeamActionState } from './actions'
import { ROLE_OPTIONS } from './roles'

/**
 * One form per member. Its own useActionState, so an error lands on the row it belongs to
 * rather than at the top of a list of forty people.
 */
export function MemberRoleForm({
  userId,
  role,
  name,
  isSelf,
}: {
  userId: string
  role: string
  name: string
  isSelf: boolean
}) {
  const [state, formAction] = useActionState<TeamActionState, FormData>(assignRole, null)

  return (
    <form action={formAction} className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input type="hidden" name="user_id" value={userId} />
        <select
          name="role"
          defaultValue={role}
          aria-label={`Role for ${name}`}
          className={`${selectClass} w-auto py-1.5 text-sm`}
        >
          {ROLE_OPTIONS.map((option) => (
            <option
              key={option.value}
              value={option.value}
              // Losing your own admin role is refused server-side too; disabling the option
              // means the refusal never has to be read as an error.
              disabled={isSelf && option.value !== 'admin'}
            >
              {option.label}
            </option>
          ))}
        </select>
        <SubmitButton
          pendingText="Saving…"
          className="rounded-full border border-black/8 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-60 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]"
        >
          Save
        </SubmitButton>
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
