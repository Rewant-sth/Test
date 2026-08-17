'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export type TeamActionState = { error: string } | { success: string } | null

/**
 * 'user' is on the list so a grant can be taken back: setting somebody to 'user' is how an
 * event_viewer is stood down once the event they were staffing is over.
 */
const roleSchema = z.enum(['admin', 'event_viewer', 'user'])

const assignSchema = z.object({
  userId: z.string().uuid(),
  role: roleSchema,
})

const grantSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  role: roleSchema,
})

/** Changing the role of somebody already on the roster. */
export async function assignRole(
  _prevState: TeamActionState,
  formData: FormData
): Promise<TeamActionState> {
  const admin = await requireAdmin()

  const parsed = assignSchema.safeParse({
    userId: formData.get('user_id'),
    role: formData.get('role'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  // Also enforced in admin_grant_role_by_email(); repeated here because this path writes
  // the profile row directly, and a lockout has no way back from inside the app.
  if (parsed.data.userId === admin.id && parsed.data.role !== 'admin') {
    return { error: 'You cannot remove your own admin role. Ask another admin to do it.' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('profiles')
    .update({ role: parsed.data.role })
    .eq('id', parsed.data.userId)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/admin/team')
  return { success: 'Role updated.' }
}

/**
 * Granting by email address. Sign-in is Google OAuth only, so an admin cannot create an
 * account for somebody — the database decides whether this lands as a role now or as an
 * invitation claimed on first sign-in.
 */
export async function grantRoleByEmail(
  _prevState: TeamActionState,
  formData: FormData
): Promise<TeamActionState> {
  await requireAdmin()

  const parsed = grantSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_grant_role_by_email', {
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/admin/team')
  return {
    success:
      data === 'granted'
        ? `${parsed.data.email} already had an account — the role is set.`
        : `${parsed.data.email} will get this role the first time they sign in with Google.`,
  }
}

export async function revokeInvitation(formData: FormData): Promise<void> {
  await requireAdmin()

  const email = formData.get('email')
  if (typeof email !== 'string') return

  const supabase = await createClient()
  await supabase.from('role_invitations').delete().eq('email', email)

  revalidatePath('/admin/team')
}
