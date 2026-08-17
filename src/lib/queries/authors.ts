import { cacheLife, cacheTag } from 'next/cache'

import { tags } from '@/lib/cache-tags'
import { createPublicClient } from '@/lib/supabase/public'

/** The authors the landing page introduces. Edited rarely, so a long life is safe. */
export async function getFeaturedAuthors() {
  'use cache'
  cacheLife('days')
  cacheTag(tags.authors)

  const supabase = createPublicClient()
  const { data } = await supabase
    .from('authors')
    .select('id, name, role, bio, avatar_url, poster_url')
    .eq('is_featured', true)
    .order('name')

  return data ?? []
}
