import { Suspense } from 'react'
import Link from 'next/link'
import { Bell, Crown, Flame } from 'lucide-react'

import { ArenaBottomBar, ArenaSidebar } from '@/components/quiz/arena-nav'
import { ARENA_LINKS } from '@/lib/arena-nav'
import { getDashboard } from '@/lib/queries/arena'
import { MASCOT_SHEET } from '@/lib/mascot'
import { displayRating } from '@/lib/quiz'

/**
 * The Arena shell.
 *
 * Scoped to /arena/* on purpose — Materials, Vacancies, Blog and admin keep the site header
 * untouched. Inside here the Arena is an application with its own navigation and its own
 * status bar; outside it, nothing changes.
 */
export default function ArenaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      {/* Loaded once for the whole Arena, so a pose swap mid-question is never a request. */}
      <link rel="preload" as="image" href={MASCOT_SHEET} />

      <div className="flex gap-8">
        <aside className="hidden w-52 shrink-0 flex-col gap-6 py-8 lg:flex">
          {/* The nav highlights the current page, and on a dynamic route like /arena/[slug]
              the pathname is not known until the request — so reading it has to sit behind a
              boundary or the whole route stops prerendering.

              The fallback is the same nav without the highlight rather than an empty box. An
              empty box was measurably worse: the streamed nav renders in document order and,
              until React moves it into place, it appeared inside the third quiz card. Serving
              the real links immediately means the only thing that arrives late is which one is
              bold. */}
          <Suspense fallback={<StaticNav />}>
            <ArenaSidebar />
          </Suspense>
          <PremiumCard />
        </aside>

        <div className="min-w-0 flex-1 pb-24 lg:pb-8">
          {/* Request-scoped, so it streams rather than holding up the shell. */}
          <Suspense fallback={<div className="h-16" />}>
            <StatusBar />
          </Suspense>

          {children}
        </div>
      </div>

      <Suspense fallback={null}>
        <ArenaBottomBar />
      </Suspense>
    </div>
  )
}

/** The nav as plain links, for the instant before the highlighted one can be known. */
function StaticNav() {
  return (
    <nav className="flex flex-col gap-1" aria-label="Arena">
      {ARENA_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          <link.icon className="size-4 shrink-0" aria-hidden="true" />
          {link.label}
        </Link>
      ))}
    </nav>
  )
}

async function StatusBar() {
  const dashboard = await getDashboard()
  if (!dashboard) return <div className="h-8" />

  return (
    <div className="flex items-center justify-end gap-4 py-4 text-sm">
      {dashboard.dayStreak > 0 && (
        <span className="flex items-center gap-1.5" title="Consecutive days played">
          <Flame className="size-4 text-amber-500" aria-hidden="true" />
          <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {dashboard.dayStreak}
          </strong>
          <span className="hidden text-zinc-500 sm:inline dark:text-zinc-400">
            day{dashboard.dayStreak === 1 ? '' : 's'}
          </span>
        </span>
      )}

      <span className="flex items-center gap-1.5" title="Your rating">
        <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
        <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
          {displayRating(dashboard.rating)}
        </strong>
        <span className="hidden text-zinc-500 sm:inline dark:text-zinc-400">rating</span>
      </span>

      <Link
        href="/arena/notifications"
        aria-label={
          dashboard.unreadNotifications > 0
            ? `${dashboard.unreadNotifications} unread notifications`
            : 'Notifications'
        }
        className="relative rounded-full p-1.5 text-zinc-500 transition-colors hover:bg-black/4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
      >
        <Bell className="size-4" aria-hidden="true" />
        {dashboard.unreadNotifications > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground tabular-nums">
            {Math.min(dashboard.unreadNotifications, 9)}
          </span>
        )}
      </Link>
    </div>
  )
}

/**
 * The upgrade card.
 *
 * It links to a page that explains what premium unlocks and how to pay, because that is how
 * paid access already works in this product — an admin grants it after payment, the same as
 * roadmap access and event fees. A button that opened a checkout would be promising something
 * there is no gateway to deliver.
 */
function PremiumCard() {
  return (
    <Link
      href="/arena/premium"
      className="flex flex-col gap-2 rounded-xl border border-amber-300/50 bg-gradient-to-b from-amber-50 to-white p-4 transition-colors hover:border-amber-400 dark:border-amber-500/30 dark:from-amber-950/30 dark:to-zinc-900"
    >
      <Crown className="size-5 text-amber-500" aria-hidden="true" />
      <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Go Premium</span>
      <span className="text-xs text-zinc-500 dark:text-zinc-400">
        Every bank, full analysis, and no limits.
      </span>
    </Link>
  )
}
