import { createClient } from '@/lib/supabase/server'
import type { Enums } from '@/lib/supabase/database.types'

export type CommentTargetType = Enums<'comment_target_type'>

export type CommentWithAuthor = {
  id: string
  target_type: CommentTargetType
  target_id: string
  parent_id: string | null
  depth: number
  author_id: string
  body: string
  image_url: string | null
  comment_type: Enums<'comment_type'>
  is_accepted_answer: boolean
  upvotes: number
  reply_count: number
  deleted_at: string | null
  client_ref_id: string | null
  created_at: string
  updated_at: string
  author: { display_name: string | null; avatar_url: string | null } | null
}

export async function getCommentsForTarget(
  targetType: CommentTargetType,
  targetId: string,
  currentUserId: string | null
): Promise<{ comments: CommentWithAuthor[]; upvotedIds: string[] }> {
  const supabase = await createClient()

  const commentsQuery = supabase
    .from('comments')
    .select('*, author:profiles!comments_author_id_fkey(display_name, avatar_url)')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .order('created_at', { ascending: true })

  const upvotesQuery = currentUserId
    ? supabase.from('comment_upvotes').select('comment_id').eq('user_id', currentUserId)
    : null

  const [{ data: comments, error }, upvotesResult] = await Promise.all([
    commentsQuery,
    upvotesQuery ?? Promise.resolve({ data: null }),
  ])

  if (error) {
    console.error('getCommentsForTarget failed:', error)
  }

  // Deleted comments are still returned because replies hang off them in the tree,
  // but their content never needs to reach the browser.
  const rows = ((comments as CommentWithAuthor[] | null) ?? []).map((c) =>
    c.deleted_at ? { ...c, body: '', image_url: null } : c
  )

  return {
    comments: rows,
    upvotedIds: (upvotesResult.data ?? []).map((row) => row.comment_id),
  }
}
