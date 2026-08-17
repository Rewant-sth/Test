import { cacheLife, cacheTag } from 'next/cache'

import type { AchievementCode } from '@/lib/achievements'
import { tags } from '@/lib/cache-tags'
import { createClient } from '@/lib/supabase/server'
import { createPublicClient } from '@/lib/supabase/public'

export type QuizDomain = {
  id: string
  name: string
  slug: string
  questionCount: number
}

export type LeaderboardRow = {
  userId: string
  /** Already resolved for anonymity by the database — never a real name for a hidden player. */
  displayName: string | null
  /** Slug for /players/<handle>. */
  handle: string | null
  avatarUrl: string | null
  rating: number
  solved: number
  correct: number
  bestStreak: number
  totalMs: number
  /** Badges this player has earned, newest first. Public — `achievement_unlocks` is readable
   *  by everyone, because a badge nobody else can see is a badge that persuades nobody. */
  badges: AchievementCode[]
}

export type Standing = {
  rating: number
  solved: number
  correct: number
  currentStreak: number
  bestStreak: number
  totalMs: number
}

/**
 * Domains that have something to play.
 *
 * Through the `quiz_domains()` function rather than a select, and this is not a style choice:
 * `quiz_questions` is admin-only, so counting it with an ordinary client returns zero for
 * every normal user and the arena would look empty to everyone but an admin. The function
 * returns counts and nothing else.
 *
 * Cookie-free, so it is cacheable and safe to call from generateMetadata — a request-scoped
 * client there would read cookies and stop the route prerendering at all.
 */
export async function getQuizDomains(): Promise<QuizDomain[]> {
  'use cache'
  cacheLife('minutes')
  cacheTag(tags.quizQuestions)

  const supabase = createPublicClient()
  const { data } = await supabase.rpc('quiz_domains')

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    questionCount: Number(row.question_count),
  }))
}

/** How many banks a page of the hub shows. */
export const DOMAINS_PER_PAGE = 6

export type QuizDomainPage = {
  domains: QuizDomain[]
  total: number
  totalPages: number
  page: number
}

/**
 * One page of banks.
 *
 * Sliced from the cached list rather than fetched again: `quiz_domains()` returns one row per
 * bank, so the whole set is a few dozen rows at worst and a second round trip to Tokyo to
 * fetch six of them would cost more than holding all of them.
 */
export async function getQuizDomainPage(page = 1): Promise<QuizDomainPage> {
  const domains = await getQuizDomains()
  const total = domains.length
  const totalPages = Math.max(1, Math.ceil(total / DOMAINS_PER_PAGE))
  // Clamped rather than allowed to run off the end: the page number comes from a URL, and a
  // stale link should land on the last page rather than on nothing at all.
  const current = Math.min(Math.max(Number.isFinite(page) && page > 0 ? Math.floor(page) : 1, 1), totalPages)
  const from = (current - 1) * DOMAINS_PER_PAGE

  return {
    domains: domains.slice(from, from + DOMAINS_PER_PAGE),
    total,
    totalPages,
    page: current,
  }
}

export async function getDomainBySlug(slug: string): Promise<QuizDomain | null> {
  const domains = await getQuizDomains()
  return domains.find((domain) => domain.slug === slug) ?? null
}

/**
 * The leaderboard for a domain.
 *
 * Reads `quiz_ratings`, which holds one row per player per domain rather than one per answer,
 * so this stays a small indexed read no matter how much anybody plays. The minimum of 20
 * solved is the same threshold the partial index is built on, and it is there because a rating
 * from three answers is noise.
 */
export const LEADERBOARD_PER_PAGE = 20

export type LeaderboardPage = {
  rows: LeaderboardRow[]
  total: number
  totalPages: number
  page: number
  /** Rank of the first row on this page, so page 3 starts at 41 rather than at 1. */
  offset: number
}

/**
 * One page of the board.
 *
 * The count rides along on the same request, which matters here more than elsewhere: this is
 * the one Arena list that grows with every player who reaches twenty answers, and a second
 * query for the total would double the cost of the page that gets busiest.
 */
export async function getLeaderboardPage(
  examCategoryId: string,
  page = 1
): Promise<LeaderboardPage> {
  // A board is the same for everybody looking at it, so it is computed once a minute rather
  // than once a request. This is the page that gets busiest — every player checks their own
  // board — and it was three round trips per view before.
  //
  // Cached reads cannot touch cookies, which is why this goes through the cookie-free client.
  // Every table it reads (`quiz_ratings`, `player_identities`, `achievement_unlocks`) carries
  // a `using (true)` select policy, so the anon role sees exactly what a signed-in one would.
  // Nothing here is per-viewer: the "you" highlight is applied by the component from a user id
  // passed in separately, which is what keeps this cacheable at all.
  'use cache'
  cacheLife('minutes')
  cacheTag(tags.leaderboards)

  const supabase = createPublicClient()
  const current = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1
  const from = (current - 1) * LEADERBOARD_PER_PAGE

  const { data, count, error } = await supabase
    .from('quiz_ratings')
    .select(
      'user_id, rating, solved, correct, best_streak, total_ms',
      { count: 'exact' }
    )
    .eq('exam_category_id', examCategoryId)
    .gte('solved', 20)
    .order('rating', { ascending: false })
    // Ties are broken by who got there on fewer answers, then by id, so the order is total —
    // without it a player could appear twice across two pages, or not at all.
    .order('solved', { ascending: true })
    .order('user_id', { ascending: true })
    .range(from, from + LEADERBOARD_PER_PAGE - 1)

  // PGRST103 is an out-of-range range(); it means the page is past the end, not a failure.
  const total = error?.code === 'PGRST103' ? 0 : (count ?? 0)

  const ids = (data ?? []).map((row) => row.user_id)
  const [badges, identities] = await Promise.all([badgesFor(ids), publicIdentitiesFor(ids)])

  return {
    rows: toLeaderboardRows(data, badges, identities),
    total,
    totalPages: Math.max(1, Math.ceil(total / LEADERBOARD_PER_PAGE)),
    page: current,
    offset: from,
  }
}

export async function getLeaderboard(
  examCategoryId: string,
  limit = 20
): Promise<LeaderboardRow[]> {
  'use cache'
  cacheLife('minutes')
  cacheTag(tags.leaderboards)

  const supabase = createPublicClient()

  const { data } = await supabase
    .from('quiz_ratings')
    .select('user_id, rating, solved, correct, best_streak, total_ms')
    .eq('exam_category_id', examCategoryId)
    .gte('solved', 20)
    .order('rating', { ascending: false })
    .order('solved', { ascending: true })
    .order('user_id', { ascending: true })
    .limit(limit)

  const ids = (data ?? []).map((row) => row.user_id)
  const [badges, identities] = await Promise.all([badgesFor(ids), publicIdentitiesFor(ids)])
  return toLeaderboardRows(data, badges, identities)
}

type RawRatingRow = {
  user_id: string
  rating: number
  solved: number
  correct: number
  best_streak: number
  total_ms: number
}

export type PublicIdentity = {
  handle: string
  publicName: string
  avatarUrl: string | null
  isAnonymous: boolean
}

/**
 * Who these players are, publicly.
 *
 * Reads `player_identities` rather than joining `profiles`, and that is the whole point of the
 * table: a hidden player's real name is not in it, so no query here can leak one by forgetting
 * to check a flag. `profiles` is no longer readable for hidden players anyway, so the join this
 * replaces would now return nulls and quietly blank them off the board.
 */
export async function publicIdentitiesFor(
  userIds: string[]
): Promise<Map<string, PublicIdentity>> {
  const found = new Map<string, PublicIdentity>()
  if (userIds.length === 0) return found

  // Cookie-free: this runs inside `getLeaderboardPage`'s cached scope, and it is public data.
  const supabase = createPublicClient()
  const { data } = await supabase
    .from('player_identities')
    .select('user_id, handle, public_name, avatar_url, is_anonymous')
    .in('user_id', userIds)

  for (const row of data ?? []) {
    found.set(row.user_id, {
      handle: row.handle,
      publicName: row.public_name,
      avatarUrl: row.avatar_url,
      isAnonymous: row.is_anonymous,
    })
  }
  return found
}

function toLeaderboardRows(
  data: RawRatingRow[] | null,
  badges?: Map<string, AchievementCode[]>,
  identities?: Map<string, PublicIdentity>
): LeaderboardRow[] {
  return (data ?? []).map((row) => {
    const identity = identities?.get(row.user_id)

    return {
      userId: row.user_id,
      displayName: identity?.publicName ?? null,
      handle: identity?.handle ?? null,
      avatarUrl: identity?.avatarUrl ?? null,
      rating: row.rating,
      solved: row.solved,
      correct: row.correct,
      bestStreak: row.best_streak,
      totalMs: row.total_ms,
      badges: badges?.get(row.user_id) ?? [],
    }
  })
}

/**
 * Badges for a page of players, in one round trip.
 *
 * Called after the rows are known rather than joined onto them: PostgREST cannot aggregate a
 * child table, so a join would return one row per unlock and the page would have to be
 * reassembled client-side anyway.
 */
async function badgesFor(userIds: string[]): Promise<Map<string, AchievementCode[]>> {
  const found = new Map<string, AchievementCode[]>()
  if (userIds.length === 0) return found

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('achievement_unlocks')
    .select('user_id, code, unlocked_at')
    .in('user_id', userIds)
    .order('unlocked_at', { ascending: false })

  for (const row of data ?? []) {
    const list = found.get(row.user_id) ?? []
    list.push(row.code as AchievementCode)
    found.set(row.user_id, list)
  }
  return found
}

/** The signed-in player's standing in one domain, or null if they have never played it. */
export async function getStanding(examCategoryId: string): Promise<Standing | null> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return null

  const { data } = await supabase
    .from('quiz_ratings')
    .select('rating, solved, correct, current_streak, best_streak, total_ms')
    .eq('exam_category_id', examCategoryId)
    .eq('user_id', userId)
    .maybeSingle()

  if (!data) return null

  return {
    rating: data.rating,
    solved: data.solved,
    correct: data.correct,
    currentStreak: data.current_streak,
    bestStreak: data.best_streak,
    totalMs: data.total_ms,
  }
}

/**
 * Where the signed-in player sits in a domain, counting only rated players.
 *
 * A count of "how many are above me" rather than a window function over the whole table: the
 * leaderboard only ever shows a page of rows, but somebody in 200th place still wants to know
 * they are 200th, and counting is an index scan rather than a sort of everyone.
 *
 * Null when they are not yet rated — under 20 answers there is no rank to give.
 */
export async function getRank(examCategoryId: string): Promise<number | null> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return null

  const { data: mine } = await supabase
    .from('quiz_ratings')
    .select('rating, solved')
    .eq('exam_category_id', examCategoryId)
    .eq('user_id', userId)
    .maybeSingle()

  if (!mine || mine.solved < 20) return null

  const { count } = await supabase
    .from('quiz_ratings')
    .select('user_id', { count: 'exact', head: true })
    .eq('exam_category_id', examCategoryId)
    .gte('solved', 20)
    .gt('rating', mine.rating)

  return (count ?? 0) + 1
}

/**
 * The signed-in player's standing in every domain at once, keyed by domain id.
 *
 * One query rather than one per domain: the hub shows a card per domain and would otherwise
 * fan out into as many round trips as there are banks, each crossing to Tokyo.
 */
export async function getMyStandings(): Promise<Map<string, Standing>> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return new Map()

  const { data } = await supabase
    .from('quiz_ratings')
    .select('exam_category_id, rating, solved, correct, current_streak, best_streak, total_ms')
    .eq('user_id', userId)

  return new Map(
    (data ?? []).map((row) => [
      row.exam_category_id,
      {
        rating: row.rating,
        solved: row.solved,
        correct: row.correct,
        currentStreak: row.current_streak,
        bestStreak: row.best_streak,
        totalMs: row.total_ms,
      },
    ])
  )
}

/** How many saved cards are due now — the number the review link advertises. */
export async function getDueCardCount(): Promise<number> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return 0

  const { count } = await supabase
    .from('flashcards')
    .select('id', { count: 'exact', head: true })
    .lte('due_at', new Date().toISOString())

  return count ?? 0
}
