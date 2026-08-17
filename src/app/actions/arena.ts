'use server'

import { refresh } from 'next/cache'
import { z } from 'zod'

import { createClient } from '@/lib/supabase/server'

export type SettingsState = { error?: string; saved?: boolean }

const settingsSchema = z.object({
  dailyGoal: z.coerce.number().int().min(1, 'At least one a day').max(100, 'At most 100 a day'),
  notifyStreak: z.boolean(),
  notifyCardsDue: z.boolean(),
  notifyLeaderboard: z.boolean(),
  notifyVacancies: z.boolean(),
})

export async function saveArenaSettings(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { error: 'Sign in to change your settings' }

  const parsed = settingsSchema.safeParse({
    dailyGoal: formData.get('daily_goal'),
    notifyStreak: formData.get('notify_streak') === 'on',
    notifyCardsDue: formData.get('notify_cards_due') === 'on',
    notifyLeaderboard: formData.get('notify_leaderboard') === 'on',
    notifyVacancies: formData.get('notify_vacancies') === 'on',
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await supabase.from('quiz_preferences').upsert(
    {
      user_id: userId,
      daily_goal: parsed.data.dailyGoal,
      notify_streak: parsed.data.notifyStreak,
      notify_cards_due: parsed.data.notifyCardsDue,
      notify_leaderboard: parsed.data.notifyLeaderboard,
      notify_vacancies: parsed.data.notifyVacancies,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  )

  if (error) return { error: error.message }

  // The status bar and the dashboard both read the goal, so the whole route has to re-render.
  refresh()
  return { saved: true }
}

/** Marks everything read. The bell is a count, not an inbox to triage one by one. */
export async function markNotificationsRead(): Promise<void> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return

  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null)

  refresh()
}
