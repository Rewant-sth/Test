'use client'

import Image from 'next/image'
import Link from 'next/link'
import { memo, useState } from 'react'
import { ArrowUp, CircleCheck, ExternalLink, Flag, Reply as ReplyIcon, Trash2 } from 'lucide-react'

import { dangerButtonClass } from '@/lib/ui'

import { Composer } from './composer'
import { MAX_DEPTH, type CommentViewer, type CommentWithAuthor } from './types'

const TYPE_BADGE: Record<CommentWithAuthor['comment_type'], string | null> = {
  general: null,
  question: 'Question',
  resource_suggestion: 'Resource suggestion',
}

/** The database only accepts http(s) for a resource suggestion, but this is what actually
 *  ends up in an href — re-check here rather than trust a row to have come through it. */
function safeLink(body: string): string | null {
  try {
    const url = new URL(body.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

/** Drops the scheme and any trailing slash so a link reads as a destination, not a blob. */
function linkLabel(href: string): string {
  return href.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

export const CommentItem = memo(function CommentItem({
  comment,
  children,
  viewer,
  onReply,
  onUpvoteToggle,
  onDelete,
  onFlag,
  onAcceptAnswer,
  hasUpvoted,
  isParentQuestion,
  replyCount,
}: {
  comment: CommentWithAuthor
  children?: React.ReactNode
  viewer: CommentViewer | null
  onReply: (
    parentId: string,
    body: string,
    commentType: CommentWithAuthor['comment_type'],
    imageUrl: string | null
  ) => Promise<void>
  onUpvoteToggle: (comment: CommentWithAuthor, hasUpvoted: boolean) => void
  onDelete: (comment: CommentWithAuthor) => void
  onFlag: (commentId: string, reason: string) => Promise<void>
  onAcceptAnswer: (comment: CommentWithAuthor) => void
  hasUpvoted: boolean
  isParentQuestion: boolean
  replyCount: number
}) {
  const [replying, setReplying] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const [flagReason, setFlagReason] = useState('')
  const [flagSubmitting, setFlagSubmitting] = useState(false)
  const [flagged, setFlagged] = useState(false)

  const canModerate = viewer && (viewer.isAdmin || viewer.id === comment.author_id)
  const authorName = comment.author?.display_name ?? 'Anonymous'
  const badge = TYPE_BADGE[comment.comment_type]
  const resourceHref =
    comment.comment_type === 'resource_suggestion' ? safeLink(comment.body) : null

  async function submitFlag() {
    if (!flagReason.trim()) return
    setFlagSubmitting(true)
    try {
      await onFlag(comment.id, flagReason.trim())
      setFlagged(true)
      setFlagging(false)
    } finally {
      setFlagSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {authorName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-base">
            <span className="font-medium text-zinc-950 dark:text-zinc-50">{authorName}</span>
            <span className="text-zinc-400">{timeAgo(comment.created_at)}</span>
            {badge && (
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                {badge}
              </span>
            )}
            {comment.is_accepted_answer && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <CircleCheck className="h-3 w-3" />
                Accepted answer
              </span>
            )}
          </div>

          {resourceHref ? (
            <a
              href={resourceHref}
              target="_blank"
              // nofollow: a comment field that hands out followed links is a spam magnet.
              rel="noopener noreferrer nofollow"
              className="mt-1 flex w-fit max-w-full items-center gap-1.5 text-base break-all text-blue-600 underline underline-offset-2 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              {linkLabel(resourceHref)}
            </a>
          ) : (
            comment.body && (
              <p className="mt-1 text-base break-words whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                {comment.body}
              </p>
            )
          )}

          {comment.image_url && (
            <a
              href={comment.image_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block w-fit"
            >
              {/* Uploads are capped at 2MB and arbitrary in shape, so width/height are a
                  ratio hint only; `h-auto` lets the real image decide. The anchor still
                  links to the untouched original. */}
              <Image
                src={comment.image_url}
                alt={`Image shared by ${authorName}`}
                width={800}
                height={600}
                sizes="(min-width: 768px) 40rem, 100vw"
                className="h-auto max-h-80 w-auto max-w-full rounded-lg border border-black/8 dark:border-white/14.5"
              />
            </a>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-zinc-500 dark:text-zinc-400">
            {/* Signed out, this is a link to sign in rather than a disabled button — a
                disabled control swallows the click and reads as "upvoting is broken". */}
            {viewer ? (
              <button
                type="button"
                onClick={() => onUpvoteToggle(comment, hasUpvoted)}
                className={`flex items-center gap-1 hover:text-zinc-950 dark:hover:text-zinc-50 ${hasUpvoted ? 'font-medium text-blue-600 dark:text-blue-400' : ''}`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
                {comment.upvotes}
              </button>
            ) : (
              <Link
                href="/login"
                title="Sign in to upvote"
                className="flex items-center gap-1 hover:text-zinc-950 dark:hover:text-zinc-50"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                {comment.upvotes}
              </Link>
            )}

            {viewer && comment.depth < MAX_DEPTH && (
              <button type="button" onClick={() => setReplying((v) => !v)} className="flex items-center gap-1 hover:text-zinc-950 dark:hover:text-zinc-50">
                <ReplyIcon className="h-3.5 w-3.5" />
                Reply
              </button>
            )}

            {isParentQuestion && viewer?.isAdmin && !comment.is_accepted_answer && (
              <button type="button" onClick={() => onAcceptAnswer(comment)} className="flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-400">
                <CircleCheck className="h-3.5 w-3.5" />
                Mark as accepted
              </button>
            )}

            {replyCount > 0 && <span>{replyCount} {replyCount === 1 ? 'reply' : 'replies'}</span>}

            {canModerate && (
              <button type="button" onClick={() => onDelete(comment)} className="flex items-center gap-1 hover:text-red-600 dark:hover:text-red-400">
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}

            {viewer && viewer.id !== comment.author_id && !flagged && (
              <button type="button" onClick={() => setFlagging((v) => !v)} className="flex items-center gap-1 hover:text-red-600 dark:hover:text-red-400">
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
            )}
            {flagged && <span className="text-zinc-400">Reported</span>}
          </div>

          {flagging && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitFlag()
              }}
              className="mt-2 flex gap-2"
            >
              <input
                autoFocus
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                placeholder="Why are you reporting this?"
                className="flex-1 rounded-md border border-black/8 px-3 py-2 text-base dark:border-white/14.5 dark:bg-zinc-950"
              />
              <button
                type="submit"
                disabled={flagSubmitting || !flagReason.trim()}
                className={dangerButtonClass}
              >
                Submit
              </button>
            </form>
          )}

          {replying && viewer && (
            <div className="mt-2">
              <Composer
                placeholder={`Reply to ${authorName}…`}
                allowType={false}
                viewerId={viewer.id}
                onSubmit={async (body, _commentType, imageUrl) => {
                  await onReply(comment.id, body, 'general', imageUrl)
                  setReplying(false)
                }}
                onCancel={() => setReplying(false)}
                autoFocus
              />
            </div>
          )}
        </div>
      </div>
      {children && (
        <div className="ml-3 flex flex-col gap-4 border-l border-black/8 pl-3 sm:ml-11 sm:pl-4 dark:border-white/14.5">
          {children}
        </div>
      )}
    </div>
  )
})
