'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { LogOut, Menu, X } from 'lucide-react'

import { primaryButtonClass } from '@/lib/ui'

type NavLink = { href: string; label: string }

/**
 * `pending` is the prerendered state: the header ships in the static shell before the
 * session is known, so the auth control renders as a placeholder and resolves when the
 * profile streams in. Every other state means the profile has been read.
 */
export type AuthState = 'pending' | 'anonymous' | 'user' | 'staff' | 'admin'

const linkClass =
  'text-zinc-600 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50'

export function SiteNav({ authState }: { authState: AuthState }) {
  const [open, setOpen] = useState(false)

  const isAdmin = authState === 'admin'
  const isStaff = authState === 'staff'
  const isSignedIn = isAdmin || isStaff || authState === 'user'

  const links: NavLink[] = [
    { href: '/materials', label: 'Materials' },
    { href: '/roadmaps', label: 'Roadmaps' },
    { href: '/arena', label: 'Arena' },
    { href: '/vacancies', label: 'Vacancies' },
    { href: '/events', label: 'Events' },
    { href: '/blog', label: 'Blog' },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin' }] : []),
    // An event_viewer's whole panel is this one page, so it is linked directly rather than
    // through an "Admin" entry that would drop them on a dashboard they cannot open.
    ...(isStaff ? [{ href: '/admin/participants', label: 'Participants' }] : []),
  ]

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Sized to match the resolved controls so the header does not shift when it streams in.
  const authControl = authState === 'pending' ? (
    <div
      aria-hidden="true"
      className="h-[34px] w-[86px] animate-pulse rounded-full bg-black/[.06] dark:bg-white/[.08]"
    />
  ) : isSignedIn ? (
    <form action="/auth/signout" method="post">
      <button
        type="submit"
        className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-base font-medium transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
      >
        <LogOut className="h-4 w-4" />
        Log out
      </button>
    </form>
  ) : (
    <Link href="/login" className={`${primaryButtonClass} px-4 py-1.5`}>
      Log in
    </Link>
  )

  return (
    <>
      {/* desktop */}
      <nav className="hidden items-center gap-5 text-base md:flex">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={linkClass}>
            {link.label}
          </Link>
        ))}
        {authControl}
      </nav>

      {/* mobile */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="mobile-nav"
        className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-black/[.04] md:hidden dark:text-zinc-300 dark:hover:bg-[#1a1a1a]"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <div
          id="mobile-nav"
          className="absolute inset-x-0 top-full z-50 flex flex-col gap-1 border-b border-black/[.08] bg-background px-4 pb-4 shadow-lg shadow-black/[.04] md:hidden dark:border-white/[.145] dark:shadow-black/40"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              // Closed on click rather than by watching the pathname: reading the pathname
              // here would put request data in the root layout and stop routes with dynamic
              // segments from prerendering.
              onClick={() => setOpen(false)}
              className={`${linkClass} rounded-lg px-2 py-3 text-base hover:bg-black/[.03] dark:hover:bg-white/[.04]`}
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2">{authControl}</div>
        </div>
      )}
    </>
  )
}
