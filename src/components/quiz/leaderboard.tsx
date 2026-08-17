import Link from 'next/link'

import { Avatar } from '@/components/quiz/avatar'
import { BadgeArt, WinnerArt, type WinnerSlot } from '@/components/quiz/badge-art'
import { Mascot } from '@/components/quiz/mascot'
import { ACHIEVEMENT_BY_CODE, type AchievementCode } from '@/lib/achievements'
import type { LeaderboardRow } from '@/lib/queries/quiz'
import { accuracy, displayRating, formatDuration, PROVISIONAL_UNTIL, tierFor } from '@/lib/quiz'
import { cardClass } from '@/lib/ui'

/**
 * The board, with the top three on a podium.
 *
 * A podium rather than three more rows because first place should look like something worth
 * chasing — a leaderboard that treats rank 1 and rank 12 identically gives nobody a reason to
 * climb. Below the podium it goes back to rows, which is the right shape for scanning.
 *
 * The signed-in player is always on screen: highlighted where they stand if they are on this
 * page, and pinned to the bottom with their real rank if they are not. Being told "you are
 * 84th" is the information that makes the board mean anything to the other 99% of players.
 */
export function Leaderboard({
  rows,
  currentUserId,
  currentRank,
  startRank = 1,
}: {
  rows: LeaderboardRow[]
  currentUserId?: string | null
  currentRank?: number | null
  /** Rank of the first row given. Page 3 starts at 41, not at 1. */
  startRank?: number
}) {
  // The podium belongs to the top of the board. On page two onwards these are ranks 21-40 and
  // putting three of them on a podium would say they had won something.
  const isFirstPage = startRank === 1
  if (rows.length === 0) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 py-8 text-center`}>
        <Mascot pose="searching" size="lg" bob />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Nobody has placed yet. {PROVISIONAL_UNTIL} answers puts you on the board — that is
          about two rounds.
        </p>
      </div>
    )
  }

  const podium = isFirstPage ? rows.slice(0, 3) : []
  const rest = isFirstPage ? rows.slice(3) : rows
  const onThisPage = rows.some((row) => row.userId === currentUserId)

  // Second, first, third — so the tallest column sits in the middle.
  const order = [1, 0, 2] as const
  // Drawn figures rather than a number in a circle. The medals carry the place on their own,
  // which is what lets the podium be read at a glance instead of parsed.
  const slots: WinnerSlot[] = ['first', 'second', 'third']

  return (
    <div className="flex flex-col gap-3">
      {podium.length > 0 && (
      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
        {order.map((index) => {
          const row = podium[index]
          if (!row) return <div key={index} />

          const isFirst = index === 0
          const tier = tierFor(row.rating)

          return (
            <div
              key={row.userId}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center ${
                row.userId === currentUserId
                  ? 'border-accent/50 bg-accent/5'
                  : 'border-black/8 bg-white dark:border-white/14.5 dark:bg-zinc-900'
              } ${isFirst ? 'pb-6' : ''}`}
            >
              <WinnerArt
                slot={slots[index]}
                rank={index + 1}
                width={isFirst ? 104 : 78}
                className="drop-shadow-sm"
              />

              <PlayerName row={row} className="w-full truncate text-sm font-medium" />
              <span className="text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {displayRating(row.rating)}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tier.className}`}>
                {tier.name}
              </span>
              <BadgeStrip badges={row.badges} limit={isFirst ? 4 : 3} />
            </div>
          )
        })}
      </div>
      )}

      {rest.length > 0 && (
        <ol className="flex flex-col gap-2">
          {rest.map((row, index) => (
            <Row
              key={row.userId}
              rank={startRank + (isFirstPage ? index + 3 : index)}
              row={row}
              isYou={row.userId === currentUserId}
            />
          ))}
        </ol>
      )}

      {/* Off the page entirely — shown anyway, because a rank you cannot see is not a rank. */}
      {!onThisPage && currentRank && (
        <>
          <p className="text-center text-xs text-zinc-400">···</p>
          <div className={`${cardClass} flex items-center gap-3 border-accent/50 p-3`}>
            <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-accent">
              {currentRank}
            </span>
            <span className="flex-1 text-sm text-zinc-950 dark:text-zinc-50">
              You
            </span>
            <span className="text-xs text-zinc-400">keep going</span>
          </div>
        </>
      )}
    </div>
  )
}

/**
 * A player's badges, on the board rather than only on their own page.
 *
 * This is what makes an achievement worth having: earned in private it is a private note to
 * yourself, but sitting beside a name on a board it is the reason somebody else goes looking
 * for how to get one. The count carries the rest, because eight badges rendered small enough
 * to fit would be eight smudges.
 */
function BadgeStrip({
  badges,
  limit,
  className = '',
}: {
  badges: AchievementCode[]
  limit: number
  className?: string
}) {
  if (badges.length === 0) return null
  const shown = badges.slice(0, limit)

  // A phone shows three and no more. Four 24px badges plus a rating plus a name is already more
  // than fits at 390px, and the row that overflows is the row nobody can read.
  //
  // The cap is CSS rather than a breakpoint read in JavaScript: the server does not know the
  // viewport, and guessing it means either shipping the wrong markup or waiting for hydration
  // to correct itself in front of the reader. Both counts are rendered and the wrong one is
  // hidden, which costs a few bytes and is never wrong.
  const overflow = badges.length - shown.length
  const phoneOverflow = badges.length - Math.min(3, shown.length)

  return (
    <span className={`flex shrink-0 items-center gap-0.5 ${className}`}>
      {shown.map((code, index) => (
        <BadgeArt
          key={code}
          code={code}
          name={ACHIEVEMENT_BY_CODE.get(code)?.name ?? code}
          size="sm"
          className={index >= 3 ? 'hidden size-6 sm:block' : 'size-6'}
        />
      ))}
      {phoneOverflow > 0 && (
        <span className="ml-0.5 text-[10px] font-semibold tabular-nums text-zinc-400 sm:hidden">
          +{phoneOverflow}
        </span>
      )}
      {overflow > 0 && (
        <span className="ml-0.5 hidden text-[10px] font-semibold tabular-nums text-zinc-400 sm:inline">
          +{overflow}
        </span>
      )}
    </span>
  )
}

/**
 * A name on the board, linking to the profile behind it.
 *
 * The link is built from the handle, never from the name, so an anonymous player's URL gives
 * away no more than their row does.
 */
function PlayerName({ row, className = '' }: { row: LeaderboardRow; className?: string }) {
  const name = row.displayName ?? 'Anonymous'
  if (!row.handle) {
    return <span className={`${className} text-zinc-950 dark:text-zinc-50`}>{name}</span>
  }

  return (
    <Link
      href={`/players/${row.handle}`}
      className={`${className} block truncate text-zinc-950 underline-offset-2 hover:underline dark:text-zinc-50`}
    >
      {name}
    </Link>
  )
}

function Row({ rank, row, isYou }: { rank: number; row: LeaderboardRow; isYou: boolean }) {
  const tier = tierFor(row.rating)

  return (
    <li
      className={`${cardClass} flex items-center gap-3 p-3 ${isYou ? 'border-accent/50 bg-accent/5' : ''}`}
    >
      <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-zinc-400">{rank}</span>
      <Avatar url={row.avatarUrl} name={row.displayName} size={32} anonymous={!row.avatarUrl} />
      <span className="min-w-0 flex-1 truncate text-sm">
        <PlayerName row={row} />
        {isYou && <span className="ml-1.5 text-xs font-medium text-accent">you</span>}
      </span>
      <BadgeStrip badges={row.badges} limit={3} className="hidden sm:flex" />
      <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline ${tier.className}`}>
        {tier.name}
      </span>
      <span className="hidden shrink-0 text-xs tabular-nums text-zinc-400 sm:inline">
        {accuracy(row.correct, row.solved)}% ·{' '}
        {formatDuration(Math.round(row.totalMs / Math.max(row.solved, 1)))}
      </span>
      <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
        {displayRating(row.rating)}
      </span>
    </li>
  )
}
