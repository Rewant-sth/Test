'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, ExternalLink, FileText, Lock, Notebook } from 'lucide-react'

import {
  LAP_PAUSE_MS,
  PREVIEW_STAGES,
  ROADMAP_INTRO,
  STEP_MS,
  type PreviewLink,
  type PreviewStage,
  type PreviewTopic,
} from '@/lib/roadmap-highlights'
import { primaryButtonClass } from '@/lib/ui'

/**
 * A roadmap that walks itself, on the landing page.
 *
 * It is the real thing in miniature — stages down the spine, topics branching left and
 * right, the same sticker borders and the same `.roadmap-spine` / `.roadmap-branch` rules
 * the actual pages use — and it plays without being touched: a topic opens, its material
 * slides out, it is ticked off, and the walk moves to the next one. Somebody who never
 * moves their mouse still watches a roadmap being used.
 *
 * The walk stops before the locked stage rather than opening it, because that is the honest
 * demonstration: the titles are visible, the material is not.
 *
 * Hovering pauses, so a visitor who wants to read is not overtaken mid-sentence. Reduced
 * motion stops the walk entirely and leaves every step closed and untouched — an animation
 * that plays on a loop is exactly what that setting is asking us not to run.
 *
 * Everything is derived from the stages it is given, and they arrive as a prop, so the
 * content can change — or come from the database — without this file being touched.
 */

const LINK_ICON: Record<PreviewLink['kind'], typeof FileText> = {
  material: Notebook,
  paper: FileText,
  external: ExternalLink,
}

export function RoadmapShowcase({
  intro = ROADMAP_INTRO,
  stages = PREVIEW_STAGES,
  stepMs = STEP_MS,
  lapPauseMs = LAP_PAUSE_MS,
}: {
  intro?: typeof ROADMAP_INTRO
  stages?: PreviewStage[]
  stepMs?: number
  lapPauseMs?: number
}) {
  const reduceMotion = useReducedMotion()
  const [paused, setPaused] = useState(false)

  // The order the walk visits things in: every topic of every unlocked stage. The locked
  // stage is skipped, which is the point being made.
  const route = useMemo(
    () =>
      stages
        .filter((stage) => !stage.locked)
        .flatMap((stage) => stage.topics.map((topic) => topic.id)),
    [stages]
  )

  // Starts on the first topic rather than on the resting state, so the walk is already
  // underway the moment the section renders — waiting a beat before anything happens reads
  // as the page being slow rather than as a pause. -1 is still in the cycle: it is the empty
  // frame between laps, where the ticks clear before the walk sets off again.
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (reduceMotion || paused || route.length === 0) return

    const atEnd = step >= route.length - 1
    // The empty frame between laps is brief; the pause that matters is the one on the last
    // step, where the finished path is worth looking at.
    const delay = step === -1 ? 300 : atEnd ? lapPauseMs : stepMs

    const timer = setTimeout(() => {
      setStep((current) => (current >= route.length - 1 ? -1 : current + 1))
    }, delay)

    return () => clearTimeout(timer)
  }, [lapPauseMs, paused, reduceMotion, route.length, step, stepMs])

  /**
   * The walk opens one topic at a time, and an opening topic grows its card by the height of
   * the material panel inside it. That growth used to reach the document: the grid row got
   * taller, the list got taller, the section got taller, and every section below this one was
   * pushed down and pulled back up again on every step — a page that visibly twitched for as
   * long as it was on screen.
   *
   * The fix is to reserve the tallest height the list ever reaches and never give it back, so
   * the section's outer height is constant and the growth happens into space that was already
   * there. Measured rather than hardcoded, because the panel's height depends on how many
   * links a topic has and on where the text wraps at the current width.
   *
   * It settles immediately in practice: the walk starts on the first topic, which is also the
   * one with the most links, so the high-water mark is set on the first frame that opens
   * anything rather than creeping up over a lap.
   */
  const listRef = useRef<HTMLOListElement>(null)
  const [reserved, setReserved] = useState(0)

  useLayoutEffect(() => {
    const el = listRef.current
    if (!el) return

    const observer = new ResizeObserver(() => {
      const height = el.getBoundingClientRect().height
      setReserved((current) => (height > current ? height : current))
    })
    observer.observe(el)

    /**
     * A reserve measured in two columns is far too tall for one, so it is thrown away when
     * the width changes and rebuilt from whatever the new layout needs. Height-only viewport
     * changes are ignored: on mobile those are the address bar collapsing, which would
     * otherwise reset the reserve mid-walk and cause the very jump this exists to prevent.
     */
    let lastWidth = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === lastWidth) return
      lastWidth = window.innerWidth
      setReserved(0)
    }
    window.addEventListener('resize', onResize)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const openId = step >= 0 ? route[step] : null
  // Everything the walk has already been through is ticked, so progress accumulates as it
  // goes and resets with the lap.
  const done = useMemo(() => new Set(route.slice(0, Math.max(step, 0))), [route, step])
  const percent = route.length === 0 ? 0 : Math.round((done.size / route.length) * 100)

  if (stages.length === 0) return null

  return (
    <section className="bg-gradient-to-b from-white via-zinc-50 to-white dark:from-black dark:via-zinc-950/60 dark:to-black">
      <div
        className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-24 sm:px-6 sm:py-28"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <div className="flex gap-6 sm:gap-10">
          {/* The label runs up the side of the path like a spine label, with the progress
              line running through it — so the words take a margin rather than a block above
              the map, and the only horizontal text left is the map's own. */}
          <div className="hidden shrink-0 flex-col items-center gap-4 pb-2 sm:flex">
            <span className="text-xs font-medium tracking-[0.2em] text-accent uppercase [writing-mode:vertical-rl] rotate-180">
              {intro.eyebrow}
            </span>
            <div className="w-px flex-1 overflow-hidden rounded-full bg-black/[.08] dark:bg-white/[.12]">
              <motion.div
                className="w-full rounded-full bg-accent"
                animate={{ height: `${percent}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
            <span className="text-[10px] text-zinc-400 tabular-nums">
              {done.size}/{route.length}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            {/* On a narrow screen there is no margin to run a label up, so it lies flat. */}
            <div className="mb-6 flex items-center gap-3 sm:hidden">
              <span className="text-xs font-medium tracking-[0.2em] text-accent uppercase">
                {intro.eyebrow}
              </span>
              <div className="h-px flex-1 overflow-hidden rounded-full bg-black/[.08] dark:bg-white/[.12]">
                <motion.div
                  className="h-full rounded-full bg-accent"
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                />
              </div>
            </div>

            {/* The reserve lives on a wrapper rather than on the list itself, so the list is
                free to be measured at its natural height while the space it occupies in the
                document stays fixed. */}
            <div style={reserved ? { minHeight: reserved } : undefined}>
            <ol ref={listRef} className="roadmap-spine flex flex-col gap-8 md:gap-10">
          {stages.map((stage, index) => (
            <li key={stage.id} className="flex flex-col gap-4 md:gap-6">
              <div className="md:mx-auto md:w-[min(26rem,100%)]">
                <StageNode stage={stage} index={index} />
              </div>

              <ul className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-x-14 md:gap-y-4">
                {stage.topics.map((topic, topicIndex) => (
                  <li
                    key={topic.id}
                    className={`roadmap-branch ${
                      topicIndex % 2 === 0
                        ? 'roadmap-branch--left md:col-start-1'
                        : 'roadmap-branch--right md:col-start-2'
                    }`}
                  >
                    <TopicNode
                      topic={topic}
                      locked={Boolean(stage.locked)}
                      isOpen={openId === topic.id}
                      isDone={done.has(topic.id)}
                      reduceMotion={Boolean(reduceMotion)}
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
            </ol>
            </div>

            <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
              {/* Still an h2, so the section keeps its place in the outline and its words in
                  the index — just set quietly under the path rather than announcing it from
                  above, where it was competing with the thing it describes. */}
              <div className="flex max-w-sm flex-col gap-1">
                <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">
                  {intro.heading}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{intro.body}</p>
              </div>
              <Link
                href="/roadmaps"
                className={`${primaryButtonClass} inline-flex items-center gap-2`}
              >
                Explore the roadmaps
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* The whole path in text, for search engines and for anyone without JavaScript. */}
        <ul className="sr-only">
          {stages.map((stage) => (
            <li key={stage.id}>
              {stage.label}: {stage.topics.map((topic) => topic.label).join(', ')}.
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function StageNode({ stage, index }: { stage: PreviewStage; index: number }) {
  // Deliberately not animated. Both an on-scroll and an on-mount entrance left the stages
  // stuck at zero opacity here — holes in the middle of the path — and a stage that might
  // not appear is a far worse trade than a stage that does not fade in. The movement in this
  // section belongs to the walk anyway; the skeleton it walks along should just be there.
  return (
    <div
      className={`roadmap-node flex items-center gap-2 rounded-lg px-4 py-3 ${
        stage.locked
          ? 'border-dashed bg-white text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400'
          : 'bg-amber-200 text-amber-950 dark:bg-amber-900/70 dark:text-amber-50'
      }`}
    >
      <span className="text-sm font-bold opacity-60">{index + 1}</span>
      <span className="flex-1 text-sm font-semibold">{stage.label}</span>
      {stage.locked && (
        <span className="inline-flex items-center gap-1 rounded-full border border-current/30 px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase opacity-70">
          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
          Paid
        </span>
      )}
    </div>
  )
}

/**
 * A topic, and the material that comes out of it when the walk reaches it.
 *
 * A locked topic never opens: its title is there, its links are not — which is precisely
 * what a visitor gets on a real paid stage.
 */
function TopicNode({
  topic,
  locked,
  isOpen,
  isDone,
  reduceMotion,
}: {
  topic: PreviewTopic
  locked: boolean
  isOpen: boolean
  isDone: boolean
  reduceMotion: boolean
}) {
  const fill = locked
    ? 'border-dashed bg-white text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500'
    : isDone
      ? 'bg-emerald-200 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-50'
      : isOpen
        ? 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-50'
        : 'bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'

  return (
    <motion.div
      layout={!reduceMotion}
      // A gentle lift while it is the one being read, so the eye follows the walk.
      animate={{ scale: isOpen && !reduceMotion ? 1.03 : 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`roadmap-node roadmap-node--flat rounded-lg px-3 py-2.5 ${fill} ${
        topic.optional ? 'border-dashed' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {isDone ? (
              <motion.span
                key="done"
                initial={reduceMotion ? false : { scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.3, ease: 'backOut' }}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            ) : locked ? (
              <Lock key="lock" className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            ) : (
              <span
                key="box"
                className="h-3.5 w-3.5 rounded-sm border-2 border-current/40"
                aria-hidden="true"
              />
            )}
          </AnimatePresence>
        </span>

        <span className="min-w-0 flex-1 truncate text-sm font-medium">{topic.label}</span>

        {topic.optional && (
          <span className="shrink-0 rounded-full border border-current/30 px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase opacity-70">
            Optional
          </span>
        )}
      </div>

      <AnimatePresence initial={false}>
        {isOpen && !locked && (
          <motion.div
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 flex flex-col gap-1.5 border-t border-current/15 pt-2.5">
              {topic.links.map((link, i) => {
                const Icon = LINK_ICON[link.kind]
                return (
                  <motion.span
                    key={link.label}
                    initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: reduceMotion ? 0 : 0.06 + i * 0.07 }}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                    <span className="truncate underline decoration-current/30 underline-offset-2">
                      {link.label}
                    </span>
                  </motion.span>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
