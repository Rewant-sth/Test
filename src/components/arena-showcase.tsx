import Link from 'next/link'
import { ArrowRight, Swords } from 'lucide-react'

import { BadgeArt } from '@/components/quiz/badge-art'
import { Mascot } from '@/components/quiz/mascot'
import { ScrollReveal } from '@/components/scroll-reveal'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { TIERS } from '@/lib/quiz'
import { primaryButtonClass } from '@/lib/ui'

/**
 * The Arena, pitched to somebody who has never played it.
 *
 * The rest of the landing page is a library — materials, roadmaps, posts, things you read.
 * The Arena is the one part of the product you *do*, and a card in a three-column grid saying
 * "practice questions" would sell it as another list. So it gets a band of its own, in the
 * brand red, and it leads with the single idea that makes it different from every other quiz
 * app: the rating measures what you can do, not how long you sat there.
 *
 * Nothing here quotes a count. An earlier version led with the size of the bank, and on a bank
 * of fifty-one that number argued against the section it was in — the pitch is that the rating
 * is honest, not that the library is large, and the badges and the tier ladder make that case
 * without a figure that has to be defended.
 *
 * Everything is server-rendered and static: gradients, images and links. No client JavaScript
 * beyond the reveal wrapper the rest of the page already uses.
 */
export function ArenaShowcase() {
  return (
    <section className="relative isolate overflow-hidden">
      {/* The same lit-crimson treatment as the banner inside the Arena, so arriving there
          from here feels like the same place rather than a different product. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-30 bg-[linear-gradient(140deg,#5f0817_0%,#a91130_42%,#c81432_60%,#6d0a1b_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -top-32 left-1/4 -z-20 size-96 rounded-full bg-[#ff6b57] opacity-30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-24 -bottom-40 -z-20 size-[28rem] rounded-full bg-[#3d0b52] opacity-45 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
      />

      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <ScrollReveal className="flex flex-col items-start gap-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-sm">
            <Swords className="size-3.5" aria-hidden="true" />
            Quiz Arena
          </span>

          <h2 className="text-3xl leading-tight font-semibold text-balance text-white sm:text-4xl">
            Stop counting hours. Start measuring what you can actually answer.
          </h2>

          <p className="max-w-lg text-base leading-relaxed text-white/85">
            Every question carries a rating earned from how people really answer it. Beat one
            above your level and you climb; clear an easy one you were expected to get and you
            move by three, not thirty. There is no way to grind your way up — which is what
            makes the number worth having.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/arena"
              className={`${primaryButtonClass} inline-flex items-center gap-2 !bg-white px-6 py-3 text-base !text-[#8d0f24] hover:!bg-white/90`}
            >
              Take a round
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/badges"
              className="rounded-full border border-white/35 px-6 py-3 text-base font-medium text-white transition-colors hover:bg-white/10"
            >
              See the badges
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={120} className="flex flex-col gap-5">
          {/* The badges, laid out as a shelf. This is the part that makes somebody want to
              play — eight drawn things you do not have yet, and the requirement is one click
              away rather than a mystery. */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <ul className="grid grid-cols-4 gap-3">
              {ACHIEVEMENTS.map((achievement) => (
                <li key={achievement.code} className="flex flex-col items-center gap-1.5 text-center">
                  <BadgeArt code={achievement.code} name={achievement.name} size="md" />
                  <span className="text-[10px] leading-tight text-white/80">
                    {achievement.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* The ladder. A rating is an abstraction until you can see what the rungs are
              called and roughly where you would land on your first day. */}
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <Mascot pose="running" size="md" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="text-sm font-semibold text-white">Five rungs to climb</span>
              <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-white/80">
                {TIERS.map((tier, index) => (
                  <li key={tier.name} className="flex items-center gap-1.5">
                    {index > 0 && <span className="text-white/40">›</span>}
                    <span className={index === 0 ? 'font-semibold text-white' : ''}>
                      {tier.name}
                    </span>
                  </li>
                ))}
              </ol>
              <span className="text-[11px] text-white/60">
                Everyone starts at Foundation. Twenty answers puts you on a board.
              </span>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
