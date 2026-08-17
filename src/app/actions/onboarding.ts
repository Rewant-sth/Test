'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { claimAlias } from '@/app/actions/identity'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const EXPERIENCE = new Set(['new', 'studying', 'retaking'])
const GOALS = new Set([5, 10, 20, 30])

/**
 * Record what the player told us, and let them in.
 *
 * `onboarded_at` is set on both paths — finishing and skipping — because the question the flag
 * answers is "have we asked", not "did they reply". A form somebody has already dismissed
 * reappearing on the next visit is the fastest way to lose them.
 */
export async function completeOnboarding(formData: FormData): Promise<void> {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login?next=/arena/start')

  const rawGoal = Number(formData.get('daily_goal'))
  const rawExperience = String(formData.get('experience') ?? '')
  const rawCategory = String(formData.get('primary_category_id') ?? '')
  const rawAlias = String(formData.get('alias') ?? '').trim()

  // Asked here rather than only offered in settings, because the moment somebody is deciding
  // whether to appear on a leaderboard is before their first round, not after it. A rejected
  // name is not worth blocking onboarding over — they can set one later, and the failure is
  // one they will see again on the settings page with a proper message.
  if (rawAlias) await claimAlias(rawAlias)

  const supabase = await createClient()

  // Every field is optional. Somebody who answered two of three questions has still told us
  // more than we knew, and refusing the lot over a missing radio would be absurd.
  await supabase.from('quiz_preferences').upsert(
    {
      user_id: profile.id,
      daily_goal: GOALS.has(rawGoal) ? rawGoal : 10,
      experience: EXPERIENCE.has(rawExperience) ? rawExperience : null,
      primary_category_id: rawCategory || null,
      onboarded_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  )

  revalidatePath('/arena')
  redirect('/arena')
}

/** Not now. Recorded so it is not asked again. */
export async function skipOnboarding(): Promise<void> {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login?next=/arena')

  const supabase = await createClient()
  await supabase
    .from('quiz_preferences')
    .upsert(
      { user_id: profile.id, onboarded_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    )

  revalidatePath('/arena')
  redirect('/arena')
}
