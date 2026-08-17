/**
 * What the Arena hands out, and what earns it.
 *
 * Every one is computed from data already stored — there is no separate counter to keep in
 * step. `achievement_unlocks` records only *when* each was first earned, because that is the
 * one thing not recoverable afterwards, and because a badge that silently un-earns itself when
 * a rolling average dips would be worse than no badge.
 */

export type AchievementCode =
  | 'first_steps'
  | 'century'
  | 'week_streak'
  | 'sharpshooter'
  | 'giant_killer'
  | 'deck_cleared'
  | 'placed'
  | 'exam_ready'

export type Achievement = {
  code: AchievementCode
  name: string
  /** What earns it, in the words a player would use. */
  requirement: string
}

/**
 * Each has drawn art at `public/mascot/badges/<code>.webp`, keyed by code — there is no path
 * field here because a badge without its picture is not a state worth being able to express.
 */
export const ACHIEVEMENTS: Achievement[] = [
  { code: 'first_steps', name: 'First steps', requirement: 'Answer 10 questions' },
  { code: 'century', name: 'Century', requirement: 'Answer 100 questions' },
  { code: 'week_streak', name: 'Seven days', requirement: 'Play seven days running' },
  { code: 'sharpshooter', name: 'Sharpshooter', requirement: '90% accuracy over 20 answers' },
  { code: 'giant_killer', name: 'Giant killer', requirement: 'Beat a question 300 above your rating' },
  { code: 'deck_cleared', name: 'Deck cleared', requirement: 'Review every flashcard that is due' },
  { code: 'placed', name: 'On the board', requirement: 'Reach 20 answers and take a rank' },
  { code: 'exam_ready', name: 'Exam-ready', requirement: 'Reach a rating of 1350' },
]

export const ACHIEVEMENT_BY_CODE = new Map(ACHIEVEMENTS.map((a) => [a.code, a]))
