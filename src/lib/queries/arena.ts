import { createClient } from '@/lib/supabase/server'

/**
 * The Arena dashboard's data, in one round trip.
 *
 * Everything here comes from `quiz_dashboard()`, which computes eight aggregates in a single
 * call — fetched separately they would be eight sequential trips to a database in Tokyo, and
 * the difference is a page that appears versus one that assembles itself.
 */

export type Dashboard = {
  rating: number
  solved: number
  correct: number
  answerStreak: number
  dayStreak: number
  todayAnswered: number
  todayDelta: number
  dailyGoal: number
  bestCategoryId: string | null
  bestCategorySlug: string | null
  bestCategoryName: string | null
  rank: number | null
  ratedPlayers: number
  resumeSessionId: string | null
  resumeCategorySlug: string | null
  resumeAnswered: number | null
  resumeTarget: number | null
  unreadNotifications: number
  premium: boolean
}

export async function getDashboard(): Promise<Dashboard | null> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('quiz_dashboard')
  const row = data?.[0]
  if (!row) return null

  return {
    rating: row.rating,
    solved: row.solved,
    correct: row.correct,
    answerStreak: row.answer_streak,
    dayStreak: row.day_streak,
    todayAnswered: row.today_answered,
    todayDelta: row.today_delta,
    dailyGoal: row.daily_goal,
    bestCategoryId: row.best_category_id,
    bestCategorySlug: row.best_category_slug,
    bestCategoryName: row.best_category_name,
    rank: row.rank,
    ratedPlayers: row.rated_players,
    resumeSessionId: row.resume_session_id,
    resumeCategorySlug: row.resume_category_slug,
    resumeAnswered: row.resume_answered,
    resumeTarget: row.resume_target,
    unreadNotifications: row.unread_notifications,
    premium: row.premium,
  }
}

export type SeriesPoint = {
  day: string
  answered: number
  correct: number
  accuracy: number
  rating: number | null
}

/** Daily accuracy and closing rating. Empty days are included, not skipped. */
export async function getTimeseries(days = 14): Promise<SeriesPoint[]> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('quiz_timeseries', { p_days: days })
  return (data ?? []).map((row) => ({
    day: row.day,
    answered: row.answered,
    correct: row.correct,
    accuracy: row.accuracy,
    rating: row.rating,
  }))
}

export type NeighbourRow = {
  rank: number
  userId: string
  displayName: string | null
  avatarUrl: string | null
  rating: number
  correct: number
  solved: number
  isYou: boolean
}

/** The board either side of the caller — a position rather than a number. */
export async function getNeighbourhood(
  examCategoryId: string,
  span = 2
): Promise<NeighbourRow[]> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('leaderboard_neighbourhood', {
    p_exam_category_id: examCategoryId,
    p_span: span,
  })

  return (data ?? []).map((row) => ({
    rank: row.rank,
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    rating: row.rating,
    correct: row.correct,
    solved: row.solved,
    isYou: row.is_you,
  }))
}

/** Greeting that matches the clock the reader is actually looking at. */
export function greeting(now = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Kathmandu',
    }).format(now)
  )
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
