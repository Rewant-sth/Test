import Link from 'next/link'
import { ArrowRight, BellRing } from 'lucide-react'

import { HighlightText, postTermsIn } from '@/components/highlight-text'
import { getLatestTranslatedNotices } from '@/lib/queries/vacancies'
import { detectRole } from '@/lib/vacancy-keywords'
import { secondaryButtonClass } from '@/lib/ui'

/**
 * How each slip hangs. Fixed rather than random, and that is not a shortcut: this renders on
 * the server, so `Math.random()` would produce one arrangement in the HTML and a different one
 * after hydration — React would either warn about the mismatch or visibly re-pin every slip
 * on load. A hand-picked set is stable, reviewable, and looks no less irregular.
 *
 * The angles are larger than they were (roughly one to two and a half degrees) and the
 * hanging heights only apply from `lg`, where the slips actually sit in a row. Stacked one per
 * column on a phone, an offset is not "pinned at a different height", it is just a gap.
 */
const PINNED = [
  { tilt: '-rotate-[2.1deg]', hang: 'lg:mt-0' },
  { tilt: 'rotate-[1.5deg]', hang: 'lg:mt-12' },
  { tilt: '-rotate-[1deg]', hang: 'lg:mt-3' },
  { tilt: 'rotate-[2.4deg]', hang: 'lg:mt-16' },
] as const

/**
 * The newest vacancy notices, on the landing page, as slips pinned to a board.
 *
 * The card grid this replaced was accurate and completely anonymous — four rounded rectangles
 * that could have been blog posts, products or anything else. A commission notice is a
 * physical thing in Nepal: it goes up on a board and into Gorkhapatra, and people go and look
 * at it. Pinning the slips says what this section is before a word of it is read, and it
 * borrows the sticker-edged, slightly-off-square language the roadmap section already uses
 * rather than inventing a second one.
 *
 * The slips hang at varied angles and heights rather than sitting in a tidy row, because a
 * real board is pinned up by hand over weeks. Hovering straightens one, which is what you do
 * to read something pinned up. The arrangement is fixed rather than random — see PINNED.
 *
 * English-only is enforced by the query rather than by a fallback here: it selects rows that
 * already have a translation, so a notice the hourly queue has not reached yet is skipped
 * instead of appearing in Devanagari on a strip that promises English. Dates are Gregorian
 * for the same reason — the full list keeps Bikram Sambat, which is what the commission
 * publishes.
 */
export async function VacancyHighlights() {
  const notices = await getLatestTranslatedNotices(4)

  // Nothing to show before the first ingest, and an empty board headed "latest vacancies" is
  // worse than no board at all.
  if (notices.length === 0) return null

  // The section itself has no background at all. A vertical gradient still has a top and a
  // bottom edge, and however soft the fade, the eye finds the line where it starts — which is
  // what was still showing against the hero. What is here instead is a wide radial glow that
  // peaks in the middle and is fully transparent well before it reaches any edge, so there is
  // no boundary left to see: the page's own background simply continues through the section.
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_50%,rgba(200,20,50,0.09),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_50%,rgba(200,20,50,0.13),transparent_72%)]"
      />
      {/* Faint ruled paper behind the board. Two hairline gradients rather than an image, so
          it costs nothing and stays crisp at any zoom. Masked radially for the same reason as
          the glow — a grid that stops on a straight line would put back the exact seam the
          rest of this is avoiding. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.035)_1px,transparent_1px)] bg-[size:30px_30px] [mask-image:radial-gradient(ellipse_70%_50%_at_50%_50%,black,transparent_75%)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]"
      />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-24 sm:px-6 sm:py-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-zinc-950 sm:text-2xl dark:text-zinc-50">
            Latest vacancies
          </h2>
          <div className="flex items-center gap-2">
            <Link
              href="/vacancies"
              className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
            >
              <BellRing className="size-4" aria-hidden="true" />
              Get alerts
            </Link>
            <Link
              href="/vacancies"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
            >
              See all
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* items-start, or the grid stretches every slip to the tallest and the hanging
            heights below have nothing to hang from. */}
        <ul className="grid items-start gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {notices.map((notice, index) => {
            // The post, marked in the title the way somebody scanning the board would mark it.
            const marked = postTermsIn(notice.title_en)
            // Null when the title names no post we recognise — an amendment covering several,
            // say. A slip with no stamp is fine; a wrongly stamped one is not.
            const role = detectRole(notice.title_en)
            const pinned = PINNED[index % PINNED.length]

            return (
              <li
                key={notice.id}
                className={`${pinned.tilt} ${pinned.hang} origin-top transition-transform duration-200 hover:rotate-0`}
              >
                {/* The slip opens the notice itself, not a page about the notice. Somebody
                    clicking a pinned notice wants to read it, and routing them to the list
                    first makes them find the same thing again.

                    A plain <a> rather than <Link>: this leaves the site for a PDF on
                    psc.gov.np, so there is nothing for the router to prefetch. New tab,
                    because the alternative is replacing the page someone was reading with a
                    PDF viewer and no way back but the back button. Falls back to the list on
                    the rare row with no file attached. */}
                <SlipShell href={notice.file_url}>
                  {/* The pin. Purely decorative, and the one place a little gloss is worth it:
                      a flat dot reads as a bullet, the highlight and shadow make it a pin. */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-accent shadow-[inset_-1px_-1px_2px_rgba(0,0,0,0.35),inset_1px_1px_2px_rgba(255,255,255,0.5),0_1px_2px_rgba(0,0,0,0.3)]"
                  />

                  <div className="flex items-start justify-between gap-2">
                    {notice.upload_date && (
                      <time
                        dateTime={notice.upload_date}
                        // Tabular figures so a column of dates lines up like a stamped register.
                        className="font-mono text-[11px] tracking-tight text-zinc-400 tabular-nums dark:text-zinc-500"
                      >
                        {new Date(`${notice.upload_date}T00:00:00Z`)
                          .toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'UTC',
                          })
                          .toUpperCase()}
                      </time>
                    )}

                    {/* The post, as an ink stamp. The inline highlight below cannot be relied
                        on for this: the title is clamped at four lines and the post is often
                        named after them, so half the board would carry no visible post at all.
                        The stamp always shows it, and reads as something done to a notice
                        rather than as a tag applied to a card. */}
                    {role && (
                      <span className="shrink-0 -rotate-3 rounded-[3px] border border-accent/35 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.1em] text-accent/80 uppercase">
                        {role}
                      </span>
                    )}
                  </div>

                  <HighlightText
                    text={notice.title_en}
                    terms={marked}
                    className="line-clamp-4 text-sm leading-relaxed text-zinc-800 group-hover:text-zinc-950 dark:text-zinc-200 dark:group-hover:text-zinc-50"
                  />
                </SlipShell>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/**
 * The slip's clickable surface. One component so the styling is written once whether the
 * destination is an external PDF or the fallback route — the two differ only in which
 * element and which attributes are needed to reach them safely.
 */
function SlipShell({ href, children }: { href: string | null; children: React.ReactNode }) {
  const className =
    'group relative flex h-full flex-col gap-2 rounded-sm border border-black/10 bg-white px-4 pt-6 pb-4 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_6px_16px_-8px_rgba(0,0,0,0.18)] transition-shadow hover:shadow-[0_2px_4px_rgba(0,0,0,0.08),0_12px_24px_-10px_rgba(0,0,0,0.25)] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none dark:border-white/10 dark:bg-zinc-900'

  if (!href) {
    return (
      <Link href="/vacancies" className={className}>
        {children}
      </Link>
    )
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  )
}
