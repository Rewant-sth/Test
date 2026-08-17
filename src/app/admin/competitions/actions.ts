'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

/**
 * Create a competition, optionally for later.
 *
 * Wraps `live_create` rather than replacing it: the question picking, the code generation and
 * the host assignment are the same for a room an admin schedules and one a player opens from
 * the Arena, and two implementations of that would drift.
 *
 * The scheduled start is written afterwards because `live_create` has no argument for it, and
 * giving it one would change a function the player-facing path also calls.
 */
export async function createCompetition(formData: FormData): Promise<void> {
  await requireAdmin()

  // Three shapes, resolved to two nullable filters. A mixed room names no domain, a subject
  // room names both, and a domain room names only the domain — the database treats a null as
  // "do not narrow on this", so no branch is needed beyond deciding what to send.
  const scope = String(formData.get('scope') ?? 'domain')
  const category = String(formData.get('exam_category_id') ?? '')
  const subjectIds = formData.getAll('subject_ids').map(String).filter(Boolean)

  if (scope === 'subjects' && subjectIds.length === 0) {
    redirect('/admin/competitions?error=subjects')
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('live_create_scoped', {
    p_title: String(formData.get('title') ?? '').trim() || 'Competition',
    p_exam_category_id: scope === 'mixed' ? undefined : category,
    p_subject_ids: scope === 'subjects' ? subjectIds : undefined,
    p_count: Number(formData.get('count') ?? 10),
    p_seconds: Number(formData.get('seconds') ?? 30),
  })

  const room = data?.[0]
  if (error || !room) redirect('/admin/competitions?error=create')

  const startsAt = String(formData.get('starts_at') ?? '').trim()
  if (startsAt) {
    // datetime-local gives a wall-clock string with no zone. It is the admin's own clock, and
    // the admin is in Kathmandu, so it is stored as such rather than being read as UTC — which
    // would schedule every competition five and three quarter hours early.
    await supabase
      .from('live_quizzes')
      .update({ starts_at: new Date(`${startsAt}:00+05:45`).toISOString() })
      .eq('id', room.id)
  }

  revalidatePath('/admin/competitions')
  redirect('/admin/competitions')
}

/** Close a room. Used for the ones that get stranded when a host closes their laptop. */
export async function endCompetition(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = String(formData.get('id') ?? '')
  if (!id) return

  const supabase = await createClient()
  await supabase.rpc('live_end', { p_quiz_id: id })

  revalidatePath('/admin/competitions')
}

/** Delete a room and everything it produced. */
export async function deleteCompetition(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = String(formData.get('id') ?? '')
  if (!id) return

  const supabase = await createClient()
  await supabase.rpc('admin_live_delete', { p_quiz_id: id })

  revalidatePath('/admin/competitions')
}
