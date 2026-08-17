import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass } from '@/lib/ui'

import { IdentityForm } from './identity-form'
import { SettingsForm } from './settings-form'

export const metadata: Metadata = { title: 'Settings — Quiz Arena', robots: { index: false } }

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Settings</h1>
      <Suspense fallback={<div className={`${cardClass} h-64 animate-pulse`} />}>
        <Body />
      </Suspense>
    </div>
  )
}

async function Body() {
  const profile = await getCurrentProfile()
  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-zinc-600 dark:text-zinc-300">Sign in to change your settings.</p>
        <Link href="/login?next=/arena/settings" className={primaryButtonClass}>Sign in</Link>
      </div>
    )
  }

  const supabase = await createClient()
  const [{ data }, { data: identity }] = await Promise.all([
    supabase
      .from('quiz_preferences')
      .select('daily_goal, notify_streak, notify_cards_due, notify_leaderboard, notify_vacancies')
      .eq('user_id', profile.id)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('display_name, alias, handle, is_anonymous, avatar_url')
      .eq('id', profile.id)
      .maybeSingle(),
  ])

  return (
    <>
    <div className={cardClass}>
      <IdentityForm
        alias={identity?.alias ?? null}
        handle={identity?.handle ?? null}
        isAnonymous={identity?.is_anonymous ?? false}
        realName={identity?.display_name ?? null}
        avatarUrl={identity?.avatar_url ?? null}
      />
    </div>

    <div className={cardClass}>
      <SettingsForm
        preferences={
          data ?? {
            daily_goal: 10,
            notify_streak: true,
            notify_cards_due: true,
            notify_leaderboard: true,
            notify_vacancies: false,
          }
        }
      />
    </div>
    </>
  )
}
