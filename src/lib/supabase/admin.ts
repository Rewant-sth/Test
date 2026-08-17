import { createClient as createSupabaseClient } from '@supabase/supabase-js'

import type { Database } from './database.types'

/**
 * Service-role client: bypasses RLS entirely.
 *
 * There is exactly one caller — the cron route that mails review requests — and it needs
 * to read every registration for a finished event, which no session can do by design.
 * Never import this from anything reachable by a request carrying a user's cookies; the
 * whole security model of this app is RLS, and this key steps around it.
 *
 * Returns null rather than throwing when the key is absent, so a deploy without it fails
 * as a clear message from the one route that needs it instead of at import time.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) return null

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
