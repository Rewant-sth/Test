/**
 * The avatars somebody can choose.
 *
 * A closed set of ten drawn portraits rather than an upload. Uploads would mean storage, a
 * moderation problem, image processing, and a way for one person to put a photograph of
 * somebody else on a public leaderboard — for a feature whose entire job is "look like
 * yourself in 24 pixels". Ten covers that.
 *
 * The list is also the allow-list. `avatar_url` is a text column a signed-in user can write to
 * directly through RLS, so anything read back out of it is checked against this before it is
 * rendered as an image source.
 */

export const AVATAR_COUNT = 10

export const AVATARS: string[] = Array.from(
  { length: AVATAR_COUNT },
  (_, index) => `/mascot/avatars/avatar-${String(index + 1).padStart(2, '0')}.webp`
)

const AVATAR_SET = new Set(AVATARS)

/**
 * Whether a stored value is one of ours.
 *
 * Deliberately not a type predicate. `url is string` would narrow the *else* branch to `never`,
 * and the else branch is where a Google profile picture is handled — a real case, not an
 * impossible one.
 */
export function isChosenAvatar(url: string | null | undefined): boolean {
  return typeof url === 'string' && AVATAR_SET.has(url)
}

/**
 * The picker is deliberately unlabelled — no names, no descriptions of appearance.
 *
 * Anything written here would be a stranger's reading of a drawing, and getting it wrong is
 * worse than saying nothing: an avatar labelled by the age, gender or ethnicity somebody else
 * perceived in it is a label the person choosing it has to accept or avoid. A number is
 * neutral, and screen readers still get something unambiguous to announce.
 */
export function avatarLabel(url: string): string {
  const index = AVATARS.indexOf(url)
  return index >= 0 ? `Avatar ${index + 1}` : 'Avatar'
}
