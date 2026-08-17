import type { AchievementCode } from '@/lib/achievements'
import { createClient } from '@/lib/supabase/server'

/**
 * What one player's page may show about them.
 *
 * The list is deliberately short, and everything absent from it is absent on purpose. There is
 * no email, no join day (only the month), no session history, no per-question record and no
 * avatar for anyone who has asked to be hidden. The test applied to each field was not "is this
 * interesting" but "could somebody use this to work out who this is, or to follow them around" —
 * a rating and an accuracy percentage cannot; a timestamped list of everything they answered
 * very nearly can.
 */
export type PublicPlayer = {
  handle: string
  name: string
  avatarUrl: string | null
  isAnonymous: boolean
  memberSince: string
  badges: AchievementCode[]
  standings: PublicStanding[]
  totalSolved: number
  totalCorrect: number
}

export type PublicStanding = {
  categoryName: string
  categorySlug: string
  rating: number
  solved: number
  correct: number
  bestStreak: number
  /** Null while provisional — a rank nobody has qualified for is not a rank. */
  rank: number | null
  ratedPlayers: number
}

/**
 * Everything the page needs, in three round trips that do not wait on each other.
 *
 * It was six, and four of them were sequential: the ranks were computed with a COUNT per bank
 * issued from a loop here, so a player active in four banks paid four trips to Tokyo one after
 * another. `player_standings` ranks every bank in one query with a window function, which is
 * both faster and the only definition of rank in the system — it used to be written out
 * separately here, in `getRank`, and inside `leaderboard_neighbourhood`.
 *
 * The identity lookup has to finish first because it is what turns a handle into a user id.
 * The other two only need that id, so they go together.
 */
export async function getPublicPlayer(handle: string): Promise<PublicPlayer | null> {
  const supabase = await createClient()

  const { data: identity } = await supabase
    .from('player_identities')
    .select('user_id, handle, public_name, avatar_url, is_anonymous, created_at')
    .ilike('handle', handle)
    .maybeSingle()

  if (!identity) return null

  const [{ data: standingRows }, { data: unlocks }] = await Promise.all([
    supabase.rpc('player_standings', { p_user: identity.user_id }),
    supabase
      .from('achievement_unlocks')
      .select('code, unlocked_at')
      .eq('user_id', identity.user_id)
      .order('unlocked_at', { ascending: false }),
  ])

  const standings: PublicStanding[] = (standingRows ?? []).map((row) => ({
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    rating: row.rating,
    solved: row.solved,
    correct: row.correct,
    bestStreak: row.best_streak,
    rank: row.rank,
    ratedPlayers: row.rated_players,
  }))

  return {
    handle: identity.handle,
    name: identity.public_name,
    avatarUrl: identity.avatar_url,
    isAnonymous: identity.is_anonymous,
    memberSince: identity.created_at,
    badges: (unlocks ?? []).map((row) => row.code as AchievementCode),
    standings,
    totalSolved: standings.reduce((sum, row) => sum + row.solved, 0),
    totalCorrect: standings.reduce((sum, row) => sum + row.correct, 0),
  }
}
