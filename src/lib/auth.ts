import { cache } from 'react'
import { redirect } from 'next/navigation'

import { createClient } from '@/lib/supabase/server'
import type { Enums } from '@/lib/supabase/database.types'

export type UserRole = Enums<'user_role'>

export type CurrentProfile = {
  id: string
  email: string | null
  role: UserRole
  displayName: string | null
  avatarUrl: string | null
}

/**
 * Roles allowed to read a participant list. event_viewer is read-only and holds it by
 * itself; admin holds it as a superset of everything else. Kept as a set rather than a
 * chain of `||` so it lines up one-for-one with can_read_participants() in the database,
 * which is the check that actually enforces this.
 */
const PARTICIPANT_ROLES = new Set<UserRole>(['admin', 'event_viewer'])

export function canReadParticipants(profile: CurrentProfile | null): boolean {
  return profile !== null && PARTICIPANT_ROLES.has(profile.role)
}

// Deduped per request: SiteHeader, admin layout, and pages that need the
// current user all call this, but it only hits Supabase once per request.
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const user = data?.claims
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, display_name, avatar_url')
    .eq('id', user.sub)
    .single()

  return {
    id: user.sub,
    email: (user.email as string | undefined) ?? null,
    role: profile?.role ?? 'user',
    displayName: profile?.display_name ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  }
})

// Defense in depth for Server Actions: RLS is the real gate, but checking
// here lets us fail fast with a clear message instead of a silent RLS no-op.
export async function requireAdmin(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!profile || profile.role !== 'admin') {
    throw new Error('Admin access required')
  }
  return profile
}

/**
 * Page-level guards. The admin layout gates the segment as a whole, but a layout does not
 * re-render on every client-side navigation, so it is a shell check rather than an
 * authorisation one — the Next.js auth guide is explicit that the check belongs next to
 * the data. Now that /admin holds pages two different roles can reach, each page states
 * which one it wants.
 *
 * These redirect rather than throw: an unauthorised person taking a wrong turn should land
 * somewhere, not on an error boundary.
 */
export async function requireAdminPage(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login')
  if (profile.role !== 'admin') redirect('/admin/participants')
  return profile
}

export async function requireParticipantAccessPage(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login')
  if (!canReadParticipants(profile)) redirect('/')
  return profile
}

/** The Server Action counterpart of requireParticipantAccessPage(). */
export async function requireParticipantAccess(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!canReadParticipants(profile)) {
    throw new Error('Event access required')
  }
  return profile!
}

export async function requireUser(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!profile) {
    throw new Error('You must be signed in')
  }
  return profile
}
