import { createClient as createSupabaseClient } from '@supabase/supabase-js'

import type { Database } from './database.types'

/**
 * Cookie-free client for content that is the same for every visitor.
 *
 * The request-scoped client in `./server` reads cookies to carry the user's session,
 * which makes any query through it request-specific and therefore uncacheable. Published
 * blog posts, materials and events are public reads served by the same anon RLS policies
 * for everyone, so they do not need a session — and going through this client is what
 * lets them live inside a `use cache` scope.
 *
 * Use `./server` instead for anything that depends on who is asking: RLS still sees the
 * anon role here, so a query that should return more to its owner will silently return
 * less through this client.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
}
