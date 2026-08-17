'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type Author = {
  id: string
  name: string
  role: string | null
  bio: string | null
  avatar_url: string | null
  poster_url: string | null
}

/**
 * How long each author holds. Enough to take in a poster, a name and a role — the bio is
 * clamped to two lines, so there is less to read here than the dwell first assumed, and
 * with only a handful of authors a long hold makes the section look static.
 */
const AUTO_ADVANCE_MS = 4000

/**
 * A scroll-snap carousel rather than one slide swapped in place.
 *
 * The track is a real horizontally scrollable element, so a phone swipes it with native
 * momentum and rubber-banding that no touch handler reproduces convincingly, and the arrows
 * and dots just call scrollTo. It also means the browser owns the animation: the slide
 * follows the finger rather than waiting for React to re-render.
 *
 * `index` is therefore derived from scroll position, never the thing that drives it — the
 * DOM is the source of truth for where the track actually is, and a swipe and a dot click
 * both end up in the same place through the same path.
 */
export function AuthorsSlider({ authors }: { authors: Author[] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  /** The same value as `index`, readable from a listener that must not re-subscribe when
   *  the slide changes — see the resize effect. */
  const indexRef = useRef(0)
  /** Hover or keyboard focus: someone is reading this one, so hold it. */
  const [held, setHeld] = useState(false)
  /** A finger or button currently down on the track. Tracked apart from `held` so that
   *  releasing a click does not also cancel the hover hold it happened inside. */
  const [pointerHeld, setPointerHeld] = useState(false)
  /** A backgrounded tab. Advancing there burns work nobody sees, and lands the viewer on
   *  a different author than the one they left — the same jarring swap the featured event
   *  bar used to do. */
  const [tabHidden, setTabHidden] = useState(false)
  /** Set once the visitor swipes, or works the arrows or dots. Their choice wins from then
   *  on: an auto-advance that talks over a deliberate move is the thing people hate about
   *  carousels, and WCAG 2.2.2 wants a way to stop moving content anyway. */
  const [stopped, setStopped] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  // Released on the window, not the track: a swipe frequently ends with the finger past
  // the edge of the element it started on, and a pointerup that never arrives would leave
  // the carousel held forever.
  useEffect(() => {
    if (!pointerHeld) return

    const release = () => setPointerHeld(false)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [pointerHeld])

  useEffect(() => {
    const sync = () => setTabHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  /** Which slide is under the viewport now — the same answer whether we scrolled or you did. */
  function handleScroll() {
    const track = trackRef.current
    if (!track) return
    const next = Math.round(track.scrollLeft / track.clientWidth)
    indexRef.current = next
    setIndex(next)
  }

  function scrollToIndex(next: number, smooth = true) {
    const track = trackRef.current
    if (!track) return
    track.scrollTo({
      left: next * track.clientWidth,
      // Someone who asked for less motion still needs to get there; they just get there
      // without the travel.
      behavior: smooth && !reducedMotion ? 'smooth' : 'auto',
    })
  }

  // Keyed on `index`, so every author gets a full dwell: the timer is torn down and rebuilt
  // whenever the slide changes, including when the visitor changes it themselves. An
  // interval would instead cut the next slide short by however long a manual move happened
  // to land after the last tick.
  useEffect(() => {
    if (authors.length < 2 || stopped || held || pointerHeld || tabHidden || reducedMotion)
      return

    const timer = setTimeout(() => {
      const track = trackRef.current
      if (!track) return
      const next = (index + 1) % authors.length
      track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' })
    }, AUTO_ADVANCE_MS)
    return () => clearTimeout(timer)
  }, [index, authors.length, stopped, held, pointerHeld, tabHidden, reducedMotion])

  // The track's scroll offset is in pixels, so a resize leaves it stranded between slides —
  // a phone rotating from portrait to landscape is the common case. Re-pin it to the
  // current slide, without animation, since nothing about this is a transition.
  //
  // Subscribed once, reading the index from a ref. Re-subscribing per slide would be worse
  // than redundant: ResizeObserver invokes its callback the moment it starts observing, so
  // every slide change would fire an instant scrollTo that cuts the smooth scroll already
  // in flight down to a jump.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    let observedOnce = false
    const observer = new ResizeObserver(() => {
      if (!observedOnce) {
        observedOnce = true
        return
      }
      track.scrollTo({ left: indexRef.current * track.clientWidth, behavior: 'auto' })
    })
    observer.observe(track)
    return () => observer.disconnect()
  }, [])

  function goTo(next: number) {
    setStopped(true)
    scrollToIndex(next)
  }

  return (
    <div
      className="flex flex-col gap-4"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      // Focus, not just hover: a keyboard user tabbing onto the dots has no pointer to
      // hold the slide with, and would otherwise have it change underneath them.
      onFocusCapture={() => setHeld(true)}
      onBlurCapture={() => setHeld(false)}
      aria-roledescription="carousel"
      aria-label="The people behind AceLoksewa"
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        // A finger down on the track only *holds* the rotation; it does not end it.
        // Stopping here was too blunt: on a phone the track spans most of the width, so
        // an ordinary vertical scroll down the page starts on it, and rotation died for
        // the rest of the visit without the visitor ever touching the carousel. Ending it
        // for good is left to the arrows and dots, which are unambiguously deliberate.
        onPointerDown={() => setPointerHeld(true)}
        // tabIndex: a scrollable region has to be reachable by keyboard, or its content is
        // only available to someone holding a pointer.
        tabIndex={0}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl outline-none [-ms-overflow-style:none] [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-scrollbar]:hidden"
      >
        {authors.map((author, i) => (
          <div
            key={author.id}
            // `w-full shrink-0`: every slide is exactly one track-width, which is what makes
            // scrollLeft / clientWidth a slide number rather than an approximation.
            className="flex w-full shrink-0 snap-center flex-col gap-4"
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${authors.length}: ${author.name}`}
            // Everything off-screen is hidden from the accessibility tree and from
            // find-in-page, so a screen reader is not read three biographies at once.
            aria-hidden={i !== index}
            inert={i !== index}
          >
            {/* One fixed height for every poster, with object-contain inside it.

                Letting each poster set its own height looked right on a single slide and
                was wrong for the carousel: a flex track is as tall as its tallest child, so
                one portrait upload stretched the whole track and left a dead gap under
                every wide banner, pushing the arrows and dots far below the content. A
                shared frame makes all the slides the same height, so the controls sit
                directly under the artwork whichever author is showing.

                object-contain, never object-cover: a poster carries text to its own edges,
                and cropping to fill the frame cuts words off. Letterboxing is the cost of
                accepting both portrait and landscape uploads. */}
            {author.poster_url ? (
              <div className="flex h-60 items-center justify-center overflow-hidden rounded-2xl sm:h-80 lg:h-96">
                <Image
                  src={author.poster_url}
                  alt={`Poster for ${author.name}`}
                  width={1600}
                  height={900}
                  sizes="(min-width: 1024px) 64rem, 100vw"
                  // The first slide is what you see and the second is where the timer takes
                  // you moments later, so neither can afford to load on demand. The rest
                  // are far enough out that scrolling reaches them first.
                  loading={i <= 1 ? 'eager' : 'lazy'}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="h-60 w-full rounded-2xl bg-gradient-to-br from-accent/15 via-accent/5 to-transparent sm:h-80 lg:h-96" />
            )}

            {/* Details sit below the artwork rather than on top of it: nothing overlaps the
                image, so contrast no longer depends on what was uploaded. */}
            {/* min-h: the other half of holding the controls still. Without it a
                three-line bio on one author and none on the next moves the dots between
                slides, which is the same jump in miniature. */}
            <div className="flex min-h-16 items-start gap-3 px-0.5">
              {author.avatar_url ? (
                <Image
                  src={author.avatar_url}
                  alt=""
                  width={56}
                  height={56}
                  className="h-12 w-12 shrink-0 rounded-full object-cover sm:h-14 sm:w-14"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-lg font-semibold text-zinc-500 sm:h-14 sm:w-14 dark:bg-zinc-800 dark:text-zinc-400">
                  {author.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-base font-medium text-zinc-950 dark:text-zinc-50">
                  {author.name}
                </p>
                {author.role && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">{author.role}</p>
                )}
                {author.bio && author.bio !== author.role && (
                  <p className="line-clamp-2 max-w-xl text-sm leading-relaxed text-balance text-zinc-400 dark:text-zinc-500">
                    {author.bio}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {authors.length > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => goTo((index - 1 + authors.length) % authors.length)}
            aria-label="Previous author"
            className="rounded-full border border-black/8 p-1.5 text-zinc-500 hover:bg-black/4 hover:text-zinc-950 dark:border-white/14.5 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5">
            {authors.map((a, i) => (
              <button
                key={a.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show ${a.name}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-5 bg-accent' : 'w-1.5 bg-zinc-300 dark:bg-zinc-700'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo((index + 1) % authors.length)}
            aria-label="Next author"
            className="rounded-full border border-black/8 p-1.5 text-zinc-500 hover:bg-black/4 hover:text-zinc-950 dark:border-white/14.5 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}
