'use client'

import Link from 'next/link'
import { useCallback, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Heart } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'

export function LikeButton({
  materialId,
  initialLikeCount,
  initialLiked,
  canLike,
}: {
  materialId: string
  initialLikeCount: number
  initialLiked: boolean
  /** False for signed-out visitors — RLS would reject the write anyway. */
  canLike: boolean
}) {
  const router = useRouter()
  const [liked, setLiked] = useState(initialLiked)
  const [count, setCount] = useState(initialLikeCount)
  const [pending, setPending] = useState(false)
  const [, startTransition] = useTransition()

  const toggle = useCallback(async () => {
    if (!canLike || pending) return

    const nextLiked = !liked
    setLiked(nextLiked)
    setCount((c) => Math.max(nextLiked ? c + 1 : c - 1, 0))
    setPending(true)

    const supabase = createClient()
    const { data: auth } = await supabase.auth.getUser()
    const userId = auth.user?.id

    let failed = !userId
    if (userId && nextLiked) {
      // The (material_id, user_id) primary key makes a double-click a no-op rather than
      // a second row, so the trigger cannot double-count.
      const { error } = await supabase
        .from('material_likes')
        .upsert(
          { material_id: materialId, user_id: userId },
          { onConflict: 'material_id,user_id', ignoreDuplicates: true }
        )
      failed = Boolean(error)
    } else if (userId) {
      const { error } = await supabase
        .from('material_likes')
        .delete()
        .eq('material_id', materialId)
        .eq('user_id', userId)
      failed = Boolean(error)
    }

    setPending(false)

    if (failed) {
      setLiked(!nextLiked)
      setCount((c) => Math.max(nextLiked ? c - 1 : c + 1, 0))
      return
    }

    // The homepage ranks by like_count, so let the server components re-read it.
    startTransition(() => router.refresh())
  }, [canLike, pending, liked, materialId, router])

  const shared = `inline-flex items-center gap-2 rounded-full border px-4 py-2 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
    liked
      ? 'border-accent bg-accent/10 text-accent'
      : 'border-black/8 text-zinc-600 hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-400 dark:hover:bg-[#1a1a1a]'
  }`

  // Signed out, this points at sign-in rather than being a disabled control that
  // silently eats the click.
  if (!canLike) {
    return (
      <Link href="/login" title="Sign in to like this material" className={shared}>
        <Heart className="h-4 w-4" />
        {count > 0 ? count : 'Like'}
      </Link>
    )
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? 'Unlike this material' : 'Like this material'}
      className={shared}
    >
      <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
      {count > 0 ? count : 'Like'}
    </button>
  )
}
