/**
 * Turning a nickname into a public identity.
 *
 * A handle is the thing that ends up in a URL and in someone's address bar, so it is derived
 * from the alias rather than chosen separately — one decision instead of two, and no way to end
 * up with `/players/ram-thapa` belonging to somebody calling themselves Momo Master.
 */

/** `Momo Master` -> `momo-master`. */
export function handleFor(alias: string): string {
  return alias
    .normalize('NFKD')
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 32)
}

/**
 * Names that must never become handles, because the routes would collide or the identity would
 * imply something the person is not.
 */
const RESERVED = new Set([
  'admin', 'administrator', 'moderator', 'mod', 'staff', 'team', 'support', 'help',
  'aceloksewa', 'official', 'arena', 'badges', 'players', 'login', 'logout', 'signup',
  'api', 'auth', 'settings', 'profile', 'me', 'new', 'null', 'undefined', 'anonymous',
])

export type AliasProblem = 'too-short' | 'too-long' | 'charset' | 'reserved'

/**
 * Whether an alias is usable at all — shape only. Whether it is *free* is a database question
 * and lives in the server action, because it cannot be answered here.
 */
export function checkAlias(alias: string): AliasProblem | null {
  const trimmed = alias.trim().replace(/\s+/g, ' ')
  if (trimmed.length < 3) return 'too-short'
  if (trimmed.length > 28) return 'too-long'
  // Letters, digits, spaces, hyphens and apostrophes. Deliberately narrow: this string is going
  // into a URL and next to other people's names, and every character class allowed here is one
  // somebody will eventually use to impersonate or to break a layout.
  if (!/^[\p{Letter}\p{Number}][\p{Letter}\p{Number} '-]*$/u.test(trimmed)) return 'charset'
  if (RESERVED.has(handleFor(trimmed))) return 'reserved'
  return null
}

export const ALIAS_PROBLEM_MESSAGE: Record<AliasProblem, string> = {
  'too-short': 'A little longer, please — at least three characters.',
  'too-long': 'Keep it under 28 characters.',
  charset: 'Letters, numbers, spaces and hyphens only.',
  reserved: 'That one is reserved. Pick another.',
}

/** How long somebody has been playing, at the resolution it is safe to publish. */
export function memberSince(iso: string): string {
  // Month and year, never the day: a precise join date is a correlation handle for anyone
  // trying to match an anonymous player to an account elsewhere.
  return new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

/**
 * Nicknames, generated here rather than asked for.
 *
 * This was a call to Gemini. It is a word list now, and that is not a downgrade: a nickname
 * generator has no need of a language model, and routing one through an API meant a network
 * round trip, a bill, a key to rotate, and a feature that broke whenever a third party had a
 * bad afternoon — all to produce two words from a space this enumerates for free.
 *
 * It also has to work at exactly the moment a model is least convenient. Somebody switching
 * their name off needs a name to switch *to*, right then, and "the assistant is unavailable"
 * is not an answer a privacy control is allowed to give.
 */
const FLAVOURS = [
  'Momo', 'Chiya', 'Gundruk', 'Sekuwa', 'Dhindo', 'Yomari', 'Chatamari', 'Sukuti',
  'Titaura', 'Lapsi', 'Bhatmas', 'Achar', 'Thukpa', 'Kwati', 'Malpuwa', 'Chiura',
  'Nimki', 'Furandana', 'Samosa', 'Jeri', 'Khuwa', 'Pustakari', 'Sinki', 'Bara',
  'Monsoon', 'Himal', 'Terai', 'Bagmati', 'Pokhara', 'Dashain', 'Tihar', 'Khukuri',
  'Topi', 'Dhaka', 'Sarangi', 'Madal', 'Rhododendron', 'Yeti', 'Danfe', 'Everest',
  'Midnight', 'Sunrise', 'Notebook', 'Highlighter', 'Revision', 'Margin', 'Footnote',
] as const

/**
 * Roles, kept deliberately neutral.
 *
 * No titles that carry a gender, a caste or a rank somebody did not choose — a generated name
 * is one you get handed rather than pick, and the one thing it must never do is tell somebody
 * who they are.
 */
const ROLES = [
  'Master', 'Guru', 'Champion', 'Legend', 'Ninja', 'Wizard', 'Scholar', 'Topper',
  'Hero', 'Boss', 'Captain', 'Sensei', 'Machine', 'Maestro', 'Whiz', 'Ace',
  'Champ', 'Chief', 'Star', 'Sage', 'Brain', 'Expert',
] as const

/** Roughly a thousand combinations — enough that two people rarely see the same shortlist. */
export const ALIAS_SPACE = FLAVOURS.length * ROLES.length

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

/**
 * A batch of candidate nicknames, deduplicated.
 *
 * Draws more than asked for because the caller has to drop the ones already taken, and a
 * suggestion screen with two options left on it looks broken. The loop is bounded rather than
 * running until it has enough: with a thousand combinations it will essentially always fill,
 * and a generator that can spin forever is worse than one that occasionally returns four.
 */
export function generateAliases(count: number): string[] {
  const seen = new Set<string>()
  for (let attempt = 0; attempt < count * 8 && seen.size < count; attempt += 1) {
    seen.add(`${pick(FLAVOURS)} ${pick(ROLES)}`)
  }
  return [...seen]
}
