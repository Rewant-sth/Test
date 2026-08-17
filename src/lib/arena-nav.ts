import { BarChart3, Compass, Home, Medal, Settings, Sparkles, Swords, User } from 'lucide-react'

/**
 * The Arena's navigation, in a module of its own.
 *
 * Deliberately not inside the client nav component: a value exported from a `'use client'`
 * module arrives in a server component as a client reference rather than the array itself, so
 * the server-rendered fallback could not map over it. Keeping the list here lets both the
 * client nav and the server fallback read the same one.
 */
export const ARENA_LINKS = [
  { href: '/arena', label: 'Home', icon: Home },
  { href: '/arena/explore', label: 'Explore', icon: Compass },
  { href: '/arena/compete', label: 'Compete', icon: Swords },
  { href: '/arena/progress', label: 'Progress', icon: BarChart3 },
  { href: '/arena/assistant', label: 'Assistant', icon: Sparkles },
  { href: '/arena/achievements', label: 'Achievements', icon: Medal },
  { href: '/arena/profile', label: 'Profile', icon: User },
  { href: '/arena/settings', label: 'Settings', icon: Settings },
] as const

/** Home must match exactly, or every Arena page lights it up as well as its own. */
export function isArenaLinkActive(pathname: string, href: string): boolean {
  return href === '/arena' ? pathname === '/arena' : pathname.startsWith(href)
}
