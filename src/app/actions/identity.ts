'use server'

import { revalidatePath } from 'next/cache'

import { getCurrentProfile } from '@/lib/auth'
import { isChosenAvatar } from '@/lib/avatars'
import { ALIAS_PROBLEM_MESSAGE, checkAlias, generateAliases, handleFor } from '@/lib/identity'
import { createClient } from '@/lib/supabase/server'

export type AliasOption = { alias: string; handle: string }

/**
 * Candidate nicknames that are actually free.
 *
 * Suggesting a name and then refusing it on submit is the worst version of this: the person has
 * already decided by then. So availability is resolved before anything is shown, and the list
 * only ever contains names that could be claimed at that moment.
 *
 * Between the check and the claim somebody else could take one — the unique index is what
 * finally decides, and `claimAlias` handles losing that race.
 *
 * Three times as many are drawn as are shown, so the taken ones can be dropped without leaving
 * a short list. One round trip either way: the availability check is a single `in` query.
 */
export async function suggestFreeAliases(count = 6): Promise<AliasOption[]> {
  const profile = await getCurrentProfile()
  if (!profile) return []

  const seen = new Set<string>()
  const candidates: AliasOption[] = []
  for (const alias of generateAliases(count * 3)) {
    if (checkAlias(alias)) continue
    const handle = handleFor(alias)
    if (seen.has(handle)) continue
    seen.add(handle)
    candidates.push({ alias, handle })
  }
  if (candidates.length === 0) return []

  const supabase = await createClient()
  const { data: taken } = await supabase
    .from('player_identities')
    .select('handle')
    .in('handle', candidates.map((option) => option.handle))

  const used = new Set((taken ?? []).map((row) => row.handle.toLowerCase()))
  return candidates.filter((option) => !used.has(option.handle)).slice(0, count)
}

export type ClaimResult = { ok: true; handle: string } | { ok: false; error: string }

/** Take a nickname, if it is still going. */
export async function claimAlias(alias: string): Promise<ClaimResult> {
  const profile = await getCurrentProfile()
  if (!profile) return { ok: false, error: 'Sign in first.' }

  const trimmed = alias.trim().replace(/\s+/g, ' ')
  const problem = checkAlias(trimmed)
  if (problem) return { ok: false, error: ALIAS_PROBLEM_MESSAGE[problem] }

  const handle = handleFor(trimmed)
  const supabase = await createClient()
  const { error } = await supabase
    .from('profiles')
    .update({ alias: trimmed, handle })
    .eq('id', profile.id)

  // 23505 is the unique index on lower(handle) — somebody claimed it in between. That is a
  // race, not a mistake by the person typing, so it says so.
  if (error?.code === '23505') {
    return { ok: false, error: 'Somebody just took that one. Try another.' }
  }
  if (error) return { ok: false, error: 'Could not save that name.' }

  revalidatePath('/arena/settings')
  revalidatePath(`/players/${handle}`)
  return { ok: true, handle }
}

/**
 * Hide or show the real name.
 *
 * The switch writes to `profiles`, and the trigger there rewrites the public projection every
 * other reader sees — so flipping it takes effect everywhere at once rather than page by page
 * as each one remembers to check.
 */
export async function setAnonymous(anonymous: boolean): Promise<{ ok: boolean; error?: string }> {
  const profile = await getCurrentProfile()
  if (!profile) return { ok: false, error: 'Sign in first.' }

  const supabase = await createClient()

  // Going anonymous without an alias would publish "Player 3f9a1c", which is not a name anybody
  // wants on a leaderboard. One is assigned first if there is none.
  if (anonymous) {
    const { data } = await supabase.from('profiles').select('alias').eq('id', profile.id).single()
    if (!data?.alias) {
      const [option] = await suggestFreeAliases(1)
      if (option) await claimAlias(option.alias)
    }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ is_anonymous: anonymous })
    .eq('id', profile.id)

  if (error) return { ok: false, error: 'Could not change that.' }

  revalidatePath('/arena/settings')
  revalidatePath('/arena/profile')
  return { ok: true }
}

/**
 * Choose a face.
 *
 * The value is checked against the shipped list rather than written through. `avatar_url` is a
 * text column RLS lets a signed-in user write to directly, so it is already possible to put an
 * arbitrary string in it — but nothing this app writes should be the thing that puts a remote
 * URL on a page other people load.
 */
export async function setAvatar(url: string): Promise<{ ok: boolean; error?: string }> {
  const profile = await getCurrentProfile()
  if (!profile) return { ok: false, error: 'Sign in first.' }
  if (!isChosenAvatar(url)) return { ok: false, error: 'That is not one of the avatars.' }

  const supabase = await createClient()
  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id)
  if (error) return { ok: false, error: 'Could not save that.' }

  revalidatePath('/arena/settings')
  revalidatePath('/arena/profile')
  return { ok: true }
}
