import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { BadgeArt } from '@/components/quiz/badge-art'
import { Mascot } from '@/components/quiz/mascot'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = { title: 'Achievements — Quiz Arena', robots: { index: false } }

export default function AchievementsPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Achievements</h1>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">
          Earned from what you have actually done — nothing here is bought or given.{' '}
          <Link href="/badges" className="text-accent underline-offset-2 hover:underline">
            See all eight
          </Link>
          .
        </p>
      </div>
      <Suspense fallback={<div className={`${cardClass} h-40 animate-pulse`} />}>
        <Badges />
      </Suspense>
    </div>
  )
}

async function Badges() {
  const profile = await getCurrentProfile()
  if (!profile) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-4 py-10 text-center`}>
        <Mascot pose="searching" size="lg" bob />
        <p className="text-zinc-500 dark:text-zinc-400">Sign in to collect achievements.</p>
        <Link href="/login?next=/arena/achievements" className={primaryButtonClass}>Sign in</Link>
      </div>
    )
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('achievement_unlocks')
    .select('code, unlocked_at')
    .eq('user_id', profile.id)

  const unlocked = new Map((data ?? []).map((row) => [row.code, row.unlocked_at]))
  const earned = ACHIEVEMENTS.filter((a) => unlocked.has(a.code)).length

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="h-2 w-40 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${Math.max((earned / ACHIEVEMENTS.length) * 100, 2)}%` }}
          />
        </span>
        <p className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
          {earned} of {ACHIEVEMENTS.length} earned
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((achievement) => {
          const at = unlocked.get(achievement.code)
          return (
            <li
              key={achievement.code}
              className={`${cardClass} flex items-center gap-4 ${
                at ? '' : 'bg-black/[0.015] dark:bg-white/[0.02]'
              }`}
            >
              <BadgeArt
                code={achievement.code}
                name={achievement.name}
                size="lg"
                locked={!at}
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={`font-medium ${
                    at ? 'text-zinc-950 dark:text-zinc-50' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {achievement.name}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {achievement.requirement}
                </span>
                {/* Earned and locked differ by more than colour: one carries a date, the other
                    says outright that it has not been earned. Greyscale alone would leave a
                    colourblind reader guessing. */}
                <span className={`text-[11px] ${at ? 'text-accent' : 'text-zinc-400'}`}>
                  {at ? `earned ${new Date(at).toLocaleDateString('en-GB')}` : 'not yet earned'}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
