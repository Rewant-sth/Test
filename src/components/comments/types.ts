import type { CommentTargetType, CommentWithAuthor } from '@/lib/comments'

export type { CommentTargetType, CommentWithAuthor }

export type CommentViewer = {
  id: string
  displayName: string | null
  avatarUrl: string | null
  isAdmin: boolean
}

export const MAX_DEPTH = 2
