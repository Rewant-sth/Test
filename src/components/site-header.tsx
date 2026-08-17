import { Suspense } from 'react'
import Link from 'next/link'

import { Logo } from '@/components/logo'
import { SiteNav } from '@/components/site-nav'
import { getCurrentProfile } from '@/lib/auth'

/**
 * The header sits in the root layout, above every page. Reading the session here
 * synchronously would make the cookie access part of every route's render and stop
 * anything in the app from being prerendered, so the session-dependent nav streams in
 * behind a Suspense boundary and the rest of the header stays in the static shell.
 */
export function SiteHeader() {
  return (
    // relative: the mobile nav panel positions itself against this header
    <header className="relative flex items-center justify-between gap-3 border-b border-black/[.08] px-4 py-4 sm:px-6 dark:border-white/[.145]">
      <Link href="/" className="shrink-0">
        <Logo size={26} />
      </Link>
      <Suspense fallback={<SiteNav authState="pending" />}>
        <SessionNav />
      </Suspense>
    </header>
  )
}

async function SessionNav() {
  const profile = await getCurrentProfile()

  if (!profile) {
    return <SiteNav authState="anonymous" />
  }

  const authState = profile.role === 'admin' ? 'admin' : profile.role === 'user' ? 'user' : 'staff'

  return <SiteNav authState={authState} />

}
