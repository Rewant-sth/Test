'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createClient } from '@/lib/supabase/client'

import { CommentItem } from './comment-item'
import { Composer, ComposerSignedOutHint } from './composer'
import { commentErrorMessage } from './errors'
import { MAX_DEPTH, type CommentTargetType, type CommentViewer, type CommentWithAuthor } from './types'

type ProfileRow = { display_name: string | null; avatar_url: string | null }

export function CommentSection({
  targetType,
  targetId,
  initialComments,
  initialUpvotedIds,
  viewer,
}: {
  targetType: CommentTargetType
  targetId: string
  initialComments: CommentWithAuthor[]
  initialUpvotedIds: string[]
  viewer: CommentViewer | null
}) {
  const supabase = useMemo(() => createClient(), [])
  const [comments, setComments] = useState<CommentWithAuthor[]>(initialComments)
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set(initialUpvotedIds))
  const profileCacheRef = useRef<Map<string, ProfileRow>>(new Map())
  const lastSeenAtRef = useRef<string>(
    initialComments.length > 0 ? initialComments[initialComments.length - 1].created_at : new Date(0).toISOString()
  )

  const fetchProfile = useCallback(
    async (authorId: string) => {
      if (profileCacheRef.current.has(authorId)) return profileCacheRef.current.get(authorId)!
      const { data } = await supabase.from('profiles').select('display_name, avatar_url').eq('id', authorId).single()
      const profile = data ?? { display_name: null, avatar_url: null }
      profileCacheRef.current.set(authorId, profile)
      return profile
    },
    [supabase]
  )

  const resyncSince = useCallback(async () => {
    const { data } = await supabase
      .from('comments')
      .select('*, author:profiles!comments_author_id_fkey(display_name, avatar_url)')
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .gt('created_at', lastSeenAtRef.current)
      .order('created_at', { ascending: true })

    if (!data || data.length === 0) return
    setComments((prev) => {
      const existingIds = new Set(prev.map((c) => c.id))
      const fresh = (data as CommentWithAuthor[]).filter((c) => !existingIds.has(c.id))
      if (fresh.length === 0) return prev
      return [...prev, ...fresh]
    })
    lastSeenAtRef.current = data[data.length - 1].created_at
  }, [supabase, targetType, targetId])

  useEffect(() => {
    const channel = supabase
      .channel(`comments:${targetType}:${targetId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments', filter: `target_id=eq.${targetId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as CommentWithAuthor
            if (row.created_at > lastSeenAtRef.current) lastSeenAtRef.current = row.created_at

            setComments((prev) => {
              if (prev.some((c) => c.id === row.id)) return prev
              if (row.client_ref_id) {
                const optimisticIndex = prev.findIndex((c) => c.id === row.client_ref_id)
                if (optimisticIndex !== -1) {
                  const next = [...prev]
                  next[optimisticIndex] = { ...row, author: prev[optimisticIndex].author }
                  return next
                }
              }
              return [...prev, { ...row, author: profileCacheRef.current.get(row.author_id) ?? null }]
            })

            if (!profileCacheRef.current.has(row.author_id)) {
              fetchProfile(row.author_id).then((profile) => {
                setComments((prev) => prev.map((c) => (c.id === row.id ? { ...c, author: profile } : c)))
              })
            }
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as CommentWithAuthor
            setComments((prev) => prev.map((c) => (c.id === row.id ? { ...c, ...row, author: c.author } : c)))
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as { id: string }
            setComments((prev) => prev.filter((c) => c.id !== row.id))
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          resyncSince()
        }
      })

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        resyncSince()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      supabase.removeChannel(channel)
    }
  }, [supabase, targetType, targetId, fetchProfile, resyncSince])

  const postComment = useCallback(
    async (
      body: string,
      parentId: string | null,
      commentType: CommentWithAuthor['comment_type'],
      imageUrl: string | null
    ) => {
      if (!viewer) return
      const clientRefId = crypto.randomUUID()
      const parent = parentId ? comments.find((c) => c.id === parentId) : null

      const optimistic: CommentWithAuthor = {
        id: clientRefId,
        target_type: targetType,
        target_id: targetId,
        parent_id: parentId,
        depth: parent ? parent.depth + 1 : 0,
        author_id: viewer.id,
        body,
        image_url: imageUrl,
        comment_type: commentType,
        is_accepted_answer: false,
        upvotes: 0,
        reply_count: 0,
        deleted_at: null,
        client_ref_id: clientRefId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        author: { display_name: viewer.displayName, avatar_url: viewer.avatarUrl },
      }

      setComments((prev) => [...prev, optimistic])
      if (parentId) {
        setComments((prev) =>
          prev.map((c) => (c.id === parentId ? { ...c, reply_count: c.reply_count + 1 } : c))
        )
      }

      const { data, error } = await supabase
        .from('comments')
        .insert({
          target_type: targetType,
          target_id: targetId,
          parent_id: parentId,
          author_id: viewer.id,
          body,
          image_url: imageUrl,
          comment_type: commentType,
          client_ref_id: clientRefId,
        })
        .select('id, created_at')
        .single()

      if (error) {
        setComments((prev) => prev.filter((c) => c.id !== clientRefId))
        if (parentId) {
          setComments((prev) =>
            prev.map((c) => (c.id === parentId ? { ...c, reply_count: Math.max(c.reply_count - 1, 0) } : c))
          )
        }
        throw new Error(commentErrorMessage(error))
      }

      setComments((prev) => prev.map((c) => (c.id === clientRefId ? { ...c, id: data.id, created_at: data.created_at } : c)))
      if (data.created_at > lastSeenAtRef.current) lastSeenAtRef.current = data.created_at
    },
    [supabase, viewer, targetType, targetId, comments]
  )

  const handleUpvoteToggle = useCallback(
    (comment: CommentWithAuthor, hasUpvoted: boolean) => {
      if (!viewer) return
      setUpvotedIds((prev) => {
        const next = new Set(prev)
        if (hasUpvoted) next.delete(comment.id)
        else next.add(comment.id)
        return next
      })
      setComments((prev) =>
        prev.map((c) => (c.id === comment.id ? { ...c, upvotes: c.upvotes + (hasUpvoted ? -1 : 1) } : c))
      )

      const op = hasUpvoted
        ? supabase.from('comment_upvotes').delete().eq('comment_id', comment.id).eq('user_id', viewer.id)
        : supabase.from('comment_upvotes').insert({ comment_id: comment.id, user_id: viewer.id })

      op.then(({ error }) => {
        if (error) {
          // rollback on failure
          setUpvotedIds((prev) => {
            const next = new Set(prev)
            if (hasUpvoted) next.add(comment.id)
            else next.delete(comment.id)
            return next
          })
          setComments((prev) =>
            prev.map((c) => (c.id === comment.id ? { ...c, upvotes: c.upvotes + (hasUpvoted ? 1 : -1) } : c))
          )
        }
      })
    },
    [supabase, viewer]
  )

  const handleDelete = useCallback(
    (comment: CommentWithAuthor) => {
      const deletedAt = new Date().toISOString()

      // Only the one row is sent — a trigger takes the replies with it, because they
      // belong to other people and this client is not allowed to touch their rows. The
      // subtree is marked here anyway so the thread disappears on the click rather than
      // a round trip later, when the cascade echoes back over realtime.
      const affected = new Set<string>([comment.id])
      for (let depth = 0; depth < MAX_DEPTH; depth += 1) {
        for (const c of comments) {
          if (!c.deleted_at && c.parent_id && affected.has(c.parent_id)) affected.add(c.id)
        }
      }

      setComments((prev) => prev.map((c) => (affected.has(c.id) ? { ...c, deleted_at: deletedAt } : c)))
      supabase.from('comments').update({ deleted_at: deletedAt }).eq('id', comment.id).then(({ error }) => {
        if (error) {
          setComments((prev) => prev.map((c) => (affected.has(c.id) ? { ...c, deleted_at: null } : c)))
        }
      })
    },
    [supabase, comments]
  )

  const handleFlag = useCallback(
    async (commentId: string, reason: string) => {
      if (!viewer) return
      const { error } = await supabase
        .from('comment_flags')
        .insert({ comment_id: commentId, reporter_id: viewer.id, reason })
      if (error && error.code !== '23505') {
        throw new Error(commentErrorMessage(error))
      }
    },
    [supabase, viewer]
  )

  const handleAcceptAnswer = useCallback(
    (comment: CommentWithAuthor) => {
      setComments((prev) => prev.map((c) => (c.id === comment.id ? { ...c, is_accepted_answer: true } : c)))
      supabase.from('comments').update({ is_accepted_answer: true }).eq('id', comment.id).then(({ error }) => {
        if (error) {
          setComments((prev) => prev.map((c) => (c.id === comment.id ? { ...c, is_accepted_answer: false } : c)))
        }
      })
    },
    [supabase]
  )

  const commentsById = useMemo(() => new Map(comments.map((c) => [c.id, c])), [comments])

  // Deleted comments are never rendered. Their surviving replies are lifted onto the
  // nearest ancestor that is still visible so they don't disappear along with the parent.
  const childrenByParent = useMemo(() => {
    const map = new Map<string, CommentWithAuthor[]>()

    function visibleParentKey(comment: CommentWithAuthor): string {
      let parentId = comment.parent_id
      while (parentId) {
        const parent = commentsById.get(parentId)
        if (!parent) return parentId // parent not loaded yet — leave it where it was
        if (!parent.deleted_at) return parent.id
        parentId = parent.parent_id
      }
      return 'root'
    }

    for (const comment of comments) {
      if (comment.deleted_at) continue
      const key = visibleParentKey(comment)
      const list = map.get(key) ?? []
      list.push(comment)
      map.set(key, list)
    }
    return map
  }, [comments, commentsById])

  function renderTree(parentKey: string, parent: CommentWithAuthor | null): React.ReactNode {
    const nodes = childrenByParent.get(parentKey)
    if (!nodes || nodes.length === 0) return null

    return nodes.map((node) => (
      <CommentItem
        key={node.id}
        comment={node}
        viewer={viewer}
        hasUpvoted={upvotedIds.has(node.id)}
        isParentQuestion={parent?.comment_type === 'question'}
        replyCount={childrenByParent.get(node.id)?.length ?? 0}
        onReply={(parentId, body, commentType, imageUrl) =>
          postComment(body, parentId, commentType, imageUrl)
        }
        onUpvoteToggle={handleUpvoteToggle}
        onDelete={handleDelete}
        onFlag={handleFlag}
        onAcceptAnswer={handleAcceptAnswer}
      >
        {renderTree(node.id, node)}
      </CommentItem>
    ))
  }

  const topLevelCount = childrenByParent.get('root')?.length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
        Discussion {topLevelCount > 0 && <span className="text-zinc-400">({topLevelCount})</span>}
      </h2>

      {viewer ? (
        <Composer
          placeholder="Share a comment, ask a question, or suggest a resource…"
          allowType
          viewerId={viewer.id}
          onSubmit={(body, commentType, imageUrl) => postComment(body, null, commentType, imageUrl)}
        />
      ) : (
        <ComposerSignedOutHint />
      )}

      <div className="flex flex-col gap-5">
        {renderTree('root', null)}
        {topLevelCount === 0 && (
          <p className="text-base text-zinc-400">No comments yet — be the first to start the discussion.</p>
        )}
      </div>
    </div>
  )
}
