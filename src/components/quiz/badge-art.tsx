import Image from 'next/image'

import type { AchievementCode } from '@/lib/achievements'

/**
 * The drawn badges and winner figures.
 *
 * These are static art sliced out of two source sheets by `scripts/build-arena-art.py` — the
 * badges masked to a circle, the winners cut to transparency — so nothing here composites or
 * measures anything at runtime. They are plain images, which is the point: a badge is the one
 * place in the Arena where the illustration *is* the content.
 *
 * Locked badges are the same file under a greyscale filter rather than a second set of grey
 * art. It halves what ships, and it makes the locked and earned states unmistakably the same
 * badge, which is what makes an unlock feel like the thing arriving in colour.
 */

const BADGE_SIZES = { sm: 48, md: 72, lg: 112, xl: 160 } as const

export function BadgeArt({
  code,
  name,
  size = 'md',
  locked = false,
  className = '',
}: {
  code: AchievementCode
  name: string
  size?: keyof typeof BADGE_SIZES
  locked?: boolean
  className?: string
}) {
  const px = BADGE_SIZES[size]

  return (
    <Image
      src={`/mascot/badges/${code}.webp`}
      alt={locked ? `${name} (locked)` : name}
      width={px}
      height={px}
      quality={85}
      className={`shrink-0 select-none ${locked ? 'opacity-45 grayscale' : ''} ${className}`}
      // Eight of these on the achievements page. Only the first row is ever above the fold.
      loading={size === 'xl' ? 'eager' : 'lazy'}
    />
  )
}

export type WinnerSlot = 'first' | 'second' | 'third' | 'champ'

/** The podium figures, used where a rank is being celebrated rather than merely listed. */
export function WinnerArt({
  slot,
  rank,
  width = 120,
  className = '',
}: {
  slot: WinnerSlot
  /** Only for the alt text — the art itself carries the place. */
  rank?: number
  width?: number
  className?: string
}) {
  const label =
    slot === 'champ' ? 'Champion' : rank ? `Rank ${rank}` : { first: 'First place', second: 'Second place', third: 'Third place' }[slot]

  return (
    <Image
      src={`/mascot/winners/${slot}.webp`}
      alt={label}
      width={width}
      height={Math.round((width * 360) / 276)}
      quality={85}
      className={`select-none ${className}`}
    />
  )
}
