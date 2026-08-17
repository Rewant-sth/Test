'use client'

import { createClient } from '@/lib/supabase/client'
import type { ProgressState } from '@/lib/roadmaps'

/**
 * Where a reader's progress is written.
 *
 * The control that calls this does not know it is Supabase. It knows one function that
 * takes a node and a state and reports whether it stuck — which is the whole point: the
 * component is about a three-way toggle and its optimistic state, not about tables and
 * upserts. Moving this storage, batching writes, or queueing them offline is a change to
 * this file and nothing else.
 *
 * Writes go straight from the browser rather than through a Server Action because a roadmap
 * page holds tens of these controls, and an action re-renders the whole route for one click.
 * RLS is the gate either way; `roadmap_id` is filled by a trigger, never sent from here.
 */
export type ProgressWrite = { nodeId: string; state: ProgressState | null }

export async function saveNodeProgress({ nodeId, state }: ProgressWrite): Promise<boolean> {
  const supabase = createClient()
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id

  if (!userId) return false

  if (state === null) {
    const { error } = await supabase
      .from('roadmap_progress')
      .delete()
      .eq('node_id', nodeId)
      .eq('user_id', userId)
    return !error
  }

  // Upsert on the (user_id, node_id) primary key, so switching from learning to done moves
  // the existing row instead of failing on a duplicate.
  const { error } = await supabase
    .from('roadmap_progress')
    .upsert({ user_id: userId, node_id: nodeId, state }, { onConflict: 'user_id,node_id' })

  return !error
}
