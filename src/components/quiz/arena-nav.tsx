'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { ARENA_LINKS, isArenaLinkActive } from '@/lib/arena-nav'

/**
 * The Arena's own navigation.
 *
 * A second navigation under the site header sounds wrong and is not: the header says where
 * you are in the site, this says where you are in the Arena. The link list itself lives in
 * lib/arena-nav so the server-rendered fallback can read it too.
 */

export function ArenaSidebar() {
  const pathname = usePathname()

  return (
    <nav className="flex flex-col gap-1" aria-label="Arena">
      {ARENA_LINKS.map((link) => {
        const active = isArenaLinkActive(pathname, link.href)
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? 'bg-accent/10 text-accent'
                : 'text-zinc-600 hover:bg-black/4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50'
            }`}
          >
            <link.icon className="size-4 shrink-0" aria-hidden="true" />
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * The same navigation on a phone, along the bottom.
 *
 * A 240px sidebar on a 390px screen leaves nothing for the content, and a hamburger hides the
 * whole product behind a tap. Five of the seven fit across the bottom; Profile and Settings
 * are reachable from the avatar menu, which is where people look for them anyway.
 */
export function ArenaBottomBar() {
  const pathname = usePathname()
  const links = ARENA_LINKS.slice(0, 5)

  return (
    <nav
      aria-label="Arena"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/8 bg-white/95 backdrop-blur lg:hidden dark:border-white/14.5 dark:bg-zinc-950/95"
    >
      <ul className="mx-auto flex max-w-lg">
        {links.map((link) => {
          const active = isArenaLinkActive(pathname, link.href)
          return (
            <li key={link.href} className="flex-1">
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                  active ? 'text-accent' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <link.icon className="size-5" aria-hidden="true" />
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
