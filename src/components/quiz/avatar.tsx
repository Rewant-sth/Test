import Image from 'next/image'

import { avatarLabel, isChosenAvatar } from '@/lib/avatars'

/**
 * A player's face, wherever one is shown.
 *
 * Three states, in order: a chosen avatar, an initial, or nothing identifying at all. The last
 * is what an anonymous player gets — `player_identities` already returns a null avatar for
 * them, so nothing here has to remember the rule, and the initial is skipped too because the
 * first letter of a real name is exactly the sort of thing anonymity is for.
 */
export function Avatar({
  url,
  name,
  size = 40,
  anonymous = false,
  className = '',
}: {
  url: string | null | undefined
  name: string | null
  size?: number
  anonymous?: boolean
  className?: string
}) {
  const shared = `shrink-0 rounded-full bg-white ring-1 ring-black/8 dark:ring-white/14.5 ${className}`

  if (typeof url === 'string' && isChosenAvatar(url)) {
    return (
      <Image
        src={url}
        alt={avatarLabel(url)}
        width={size}
        height={size}
        quality={85}
        className={`${shared} object-cover`}
        style={{ width: size, height: size }}
      />
    )
  }

  // Anyone who signed in with Google already has a picture, and it is not one of ours. It is
  // rendered with a plain <img> rather than next/image because googleusercontent.com is not in
  // `remotePatterns` — the optimizer would refuse it — and because that is what every other
  // avatar in this app already does.
  if (!anonymous && typeof url === 'string' && url.startsWith('https://')) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`${shared} object-cover`}
        style={{ width: size, height: size }}
      />
    )
  }

  const initial = !anonymous && name ? name.trim().charAt(0).toUpperCase() : null

  return (
    <span
      className={`${shared} flex items-center justify-center bg-black/5 font-semibold text-zinc-500 dark:bg-white/10 dark:text-zinc-400`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden="true"
    >
      {initial ?? '·'}
    </span>
  )
}
