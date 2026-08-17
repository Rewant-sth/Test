import type { Metadata } from 'next'
import Link from 'next/link'

import { BadgeArt } from '@/components/quiz/badge-art'
import { WinnerArt } from '@/components/quiz/badge-art'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

const DESCRIPTION =
  'The eight badges the Quiz Arena hands out, and exactly what earns each one. Every badge is computed from questions actually answered — none is bought or given.'

export const metadata: Metadata = {
  title: 'Arena badges',
  description: DESCRIPTION,
  openGraph: { title: 'Arena badges', description: DESCRIPTION, url: '/badges' },
}

/**
 * The badge catalogue, in public.
 *
 * Everything else in the Arena is behind a sign-in, which makes the badges invisible to the
 * one audience they would persuade: somebody deciding whether to start. This page is the
 * shop window — the whole set, in colour, with the requirement written next to each, and no
 * account needed to look.
 *
 * Nothing here is request-scoped, so the route is fully static.
 */
export default function BadgesPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="flex flex-col items-center gap-4 text-center">
        <WinnerArt slot="champ" width={132} />
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">Arena badges</h1>
        <p className="max-w-2xl text-lg text-zinc-500 dark:text-zinc-400">
          Eight of them. Each is earned from questions you have actually answered — there is no
          way to buy one, and nobody hands them out.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/arena" className={primaryButtonClass}>
            Start earning them
          </Link>
          <Link href="/arena/achievements" className={secondaryButtonClass}>
            See yours
          </Link>
        </div>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ACHIEVEMENTS.map((achievement) => (
          <li
            key={achievement.code}
            className={`${cardClass} flex flex-col items-center gap-3 text-center`}
          >
            <BadgeArt code={achievement.code} name={achievement.name} size="xl" />
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">{achievement.name}</h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{achievement.requirement}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* The rating is the thing three of the eight are measured against, so it gets said
          plainly here rather than left for somebody to infer from the badges. */}
      <section className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
          Why these and not a points total
        </h2>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          Points reward whoever sits down longest. The Arena rates every question by how people
          actually answer it, and rates you against the questions you beat — so an easy one you
          were expected to get right moves you by 3, not 30. Badges follow the same rule:
          Sharpshooter wants accuracy over twenty answers, Giant killer wants one question three
          hundred points above you, and Exam-ready wants a rating you cannot grind your way to.
        </p>
      </section>
    </div>
  )
}
