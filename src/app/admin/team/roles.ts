import type { UserRole } from '@/lib/auth'

/**
 * Shared by the grant form and the roster so a role is described the same way wherever it
 * appears. Ordered by how much it grants, most first.
 */
export const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  { value: 'admin', label: 'Admin', description: 'Full access to everything in this panel.' },
  {
    value: 'event_viewer',
    label: 'Event viewer',
    description: 'Read-only: participants, their questions and their reviews. Changes nothing.',
  },
  { value: 'user', label: 'Member', description: 'An ordinary signed-in account. No panel access.' },
]

export const ROLE_LABEL = Object.fromEntries(
  ROLE_OPTIONS.map((option) => [option.value, option.label])
) as Record<UserRole, string>

export const ROLE_PILL: Record<UserRole, string> = {
  admin: 'bg-accent/15 text-accent',
  event_viewer: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  user: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}
