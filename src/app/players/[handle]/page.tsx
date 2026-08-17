import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EyeOff } from 'lucide-react'

import { Avatar } from '@/components/quiz/avatar'
import { BadgeArt } from '@/components/quiz/badge-art'
import { Mascot } from '@/components/quiz/mascot'
import { ACHIEVEMENTS, ACHIEVEMENT_BY_CODE } from '@/lib/achievements'
import { memberSince } from '@/lib/identity'
import { getPublicPlayer } from '@/lib/queries/player'
import { accuracy, displayRating, tierFor } from '@/lib/quiz'
import { cardClass, secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Player',
  // Individual profiles stay out of search results. Somebody who picked a nickname to be less
  // findable should not then be indexed under it, and the badge catalogue at /badges is the
  // page that is meant to rank.
  robots: { index: false, follow: true },
}

// The shell is static; everything about the player is request-scoped and streams in.
export default function PlayerPage({ params }: { params: Promise<{ handle: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<div className={`${cardClass} h-64 animate-pulse`} />}>
        <Player params={params} />
      </Suspense>
    </div>
  )
}

async function Player({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params
  const player = await getPublicPlayer(handle)
  if (!player) notFound()

  const earned = new Set(player.badges)

  return (
    <>
      <header className={`${cardClass} flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left`}>
        {/* Their face if they picked one; the mascot only as the fallback, because a page
            about a person led by a stock character is a page about nobody. */}
        {player.avatarUrl ? (
          <Avatar url={player.avatarUrl} name={player.name} size={96} />
        ) : (
          <Mascot pose={player.badges.length >= 6 ? 'champion' : 'hero'} size="lg" />
        )}

        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">{player.name}</h1>
            {player.isAnonymous && (
              // Said outright rather than left to be inferred from an odd name. Somebody
              // playing anonymously is not hiding the fact that they are.
              <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                <EyeOff className="size-3" aria-hidden="true" />
                Playing anonymously
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Since {memberSince(player.memberSince)} · {player.totalSolved} answered ·{' '}
            {accuracy(player.totalCorrect, player.totalSolved)}% right
          </p>
        </div>

        <Link href="/badges" className={secondaryButtonClass}>
          What the badges are
        </Link>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Standing</h2>
        {player.standings.length === 0 ? (
          <p className={`${cardClass} text-sm text-zinc-500 dark:text-zinc-400`}>
            Nothing played yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {player.standings.map((standing) => {
              const tier = tierFor(standing.rating)
              return (
                <li key={standing.categorySlug} className={`${cardClass} flex flex-col gap-2`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-zinc-950 dark:text-zinc-50">
                      {standing.categoryName}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tier.className}`}>
                      {tier.name}
                    </span>
                  </div>
                  <span className="text-2xl leading-none font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {displayRating(standing.rating)}
                  </span>
                  <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    {standing.rank ? `Rank #${standing.rank}` : 'Not yet placed'} ·{' '}
                    {standing.solved} answered · {accuracy(standing.correct, standing.solved)}% ·
                    best streak {standing.bestStreak}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">
          Badges{' '}
          <span className="text-sm font-normal tabular-nums text-zinc-400">
            {earned.size} of {ACHIEVEMENTS.length}
          </span>
        </h2>
        {/* The locked ones are shown too, greyed. A page with three badges on it says "three
            badges"; a page with three of eight says what there is left to get, which is the
            only reason a stranger reads somebody else's profile. */}
        <ul className="flex flex-wrap gap-3">
          {ACHIEVEMENTS.map((achievement) => (
            <li key={achievement.code} className="flex w-20 flex-col items-center gap-1 text-center">
              <BadgeArt
                code={achievement.code}
                name={ACHIEVEMENT_BY_CODE.get(achievement.code)?.name ?? achievement.code}
                size="md"
                locked={!earned.has(achievement.code)}
              />
              <span
                className={`text-[11px] leading-tight ${
                  earned.has(achievement.code)
                    ? 'text-zinc-700 dark:text-zinc-300'
                    : 'text-zinc-400'
                }`}
              >
                {achievement.name}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
