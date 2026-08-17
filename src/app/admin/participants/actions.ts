'use server'

import { refresh } from 'next/cache'
import { z } from 'zod'

import { requireParticipantAccess } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const toggleSchema = z.object({
  registrationId: z.string().uuid(),
  /** What the row looked like when the page rendered, so this is a toggle and not a set. */
  starred: z.enum(['true', 'false']),
})

/**
 * Stars are shared across the staff, so this deliberately does not scope the delete to the
 * person who starred: whoever is working the event can clear a star somebody else set.
 *
 * Ends with refresh(). A Server Action does not re-render the page by itself, and the
 * reads here are request-time rather than cached, so there is no tag to invalidate — the
 * write landed but the client kept showing the render from before the click, which looked
 * exactly like the star had failed. refresh() re-renders the current route; updateTag is
 * for cached data, which this is not.
 */
export async function toggleQuestionStar(formData: FormData): Promise<void> {
  await requireParticipantAccess()

  const parsed = toggleSchema.safeParse({
    registrationId: formData.get('registration_id'),
    starred: formData.get('starred'),
  })
  if (!parsed.success) return

  const supabase = await createClient()

  if (parsed.data.starred === 'true') {
    await supabase
      .from('event_question_stars')
      .delete()
      .eq('registration_id', parsed.data.registrationId)
    refresh()
    return
  }

  // event_id is filled by trigger; starred_by defaults to auth.uid(), which the insert
  // policy then checks. A plain insert rather than an upsert: the table carries no UPDATE
  // policy, so an upsert's conflict branch would be refused by RLS. A duplicate here means
  // two people starred the same question at once, which is agreement, not an error.
  const { error } = await supabase
    .from('event_question_stars')
    .insert({ registration_id: parsed.data.registrationId })

  if (error && error.code !== '23505') {
    console.error(`Starring ${parsed.data.registrationId} failed: ${error.message}`)
  }

  refresh()
}
