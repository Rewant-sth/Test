import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { markNotificationsRead } from '@/app/actions/arena'
import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = { title: 'Notifications — Quiz Arena', robots: { index: false } }

export default function NotificationsPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Notifications</h1>
      <Suspense fallback={<div className={`${cardClass} h-40 animate-pulse`} />}>
        <Feed />
      </Suspense>
    </div>
  )
}

async function Feed() {
  const profile = await getCurrentProfile()
  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">Sign in to see your notifications.</p>
        <Link href="/login?next=/arena/notifications" className={primaryButtonClass}>Sign in</Link>
      </div>
    )
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('notifications')
    .select('id, kind, title, body, href, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(50)

  const rows = data ?? []
  const unread = rows.filter((row) => !row.read_at).length

  if (rows.length === 0) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 py-10 text-center`}>
        <Mascot pose="idle" size="lg" bob />
        <p className="max-w-sm text-zinc-500 dark:text-zinc-400">
          Nothing yet. You will hear from us when a streak is about to lapse, cards fall due, or
          somebody passes you on a board — and only about the things you left switched on in
          settings.
        </p>
      </div>
    )
  }

  return (
    <>
      {unread > 0 && (
        <form action={markNotificationsRead}>
          <button type="submit" className={secondaryButtonClass}>
            Mark all read ({unread})
          </button>
        </form>
      )}

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const inner = (
            <>
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">{row.title}</span>
                {row.body && (
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">{row.body}</span>
                )}
              </span>
              <time
                dateTime={row.created_at}
                className="shrink-0 text-xs text-zinc-400 tabular-nums"
              >
                {new Date(row.created_at).toLocaleDateString('en-GB')}
              </time>
            </>
          )

          const className = `${cardClass} flex items-start gap-3 p-3 ${
            row.read_at ? 'opacity-70' : 'border-accent/40'
          }`

          return (
            <li key={row.id}>
              {row.href ? (
                <Link href={row.href} className={`${className} transition-colors hover:border-accent`}>
                  {inner}
                </Link>
              ) : (
                <div className={className}>{inner}</div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
