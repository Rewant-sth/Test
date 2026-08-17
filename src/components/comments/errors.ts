/**
 * Turns a Postgres/Supabase failure into something a reader can act on.
 *
 * The composer writes to Supabase directly, so whatever the database says travels
 * straight to the screen unless it is translated here — which is how a reader ended up
 * being shown `new row for relation "comments" violates check constraint
 * "comments_body_check"`.
 */

type SupabaseishError = { code?: string | null; message?: string | null }

const CHECK_VIOLATION = '23514'
const UNIQUE_VIOLATION = '23505'
const NOT_AUTHORIZED = '42501'
/** raise_exception — every message our own triggers raise is already written for a human. */
const RAISED_BY_TRIGGER = 'P0001'

const GENERIC = 'Could not post that. Please try again.'

export function commentErrorMessage(error: SupabaseishError): string {
  const code = error.code ?? ''
  const message = error.message ?? ''

  if (code === RAISED_BY_TRIGGER && message) return message

  if (code === CHECK_VIOLATION) {
    if (message.includes('comments_body_check')) {
      return 'Write something or attach an image before posting.'
    }
    return GENERIC
  }

  if (code === NOT_AUTHORIZED) {
    return 'You are not signed in any more. Refresh the page and sign in again.'
  }

  if (code === UNIQUE_VIOLATION) {
    return 'That has already been posted.'
  }

  // Offline/aborted fetches surface as a TypeError from the network layer, with no code.
  if (!code && /fetch|network|load failed/i.test(message)) {
    return 'You appear to be offline. Check your connection and try again.'
  }

  // Anything left is raw database output — never show it verbatim.
  return GENERIC
}

/** Storage upload failures speak in HTTP terms; readers should not have to. */
export function uploadErrorMessage(error: SupabaseishError): string {
  const message = error.message ?? ''

  if (/exceeded the maximum allowed size|payload too large|413/i.test(message)) {
    return 'That image is still too large after compression. Try a smaller one.'
  }
  if (/mime type|not supported/i.test(message)) {
    return 'Use a PNG, JPEG, or WebP image.'
  }
  if (/row-level security|unauthor|jwt/i.test(message)) {
    return 'You are not signed in any more. Refresh the page and sign in again.'
  }
  if (/fetch|network|load failed/i.test(message)) {
    return 'Upload failed — check your connection and try again.'
  }
  return 'Could not upload that image. Please try again.'
}
