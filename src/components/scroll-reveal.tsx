'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Fades a block up the first time it comes into view.
 *
 * ## Nothing is invisible because an animation did not run
 *
 * The first version revealed only on `isIntersecting`, which quietly meant "invisible unless
 * this exact event happens". If you arrived below the element — the bottom of the page, a
 * restored scroll position, a jump to an anchor, or simply scrolling faster than the observer
 * settled — the callback fired once with `isIntersecting: false` and never again, and the
 * content stayed at `opacity-0` while still taking up its full height. On the landing page
 * that turned the closing call to action into several hundred pixels of blank space.
 *
 * So there are three ways in, and only the first is the animation:
 *
 * - it intersects, which is the ordinary case and the one that animates;
 * - it is already above the viewport, meaning the reader has passed it and there is nothing
 *   left to reveal on approach;
 * - the reader asked for reduced motion, in which case it was never going to animate anyway.
 *
 * The rule this is applying is one this codebase has had to learn twice: a decorative
 * animation may delay content, but it must never be the only thing that can reveal it.
 */
export function ScrollReveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // Reduced motion means show it, now, with no transition to wait on.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        // `top < 0` is "already scrolled past". Without it, anything above the viewport on
        // first paint stays hidden for the rest of the visit.
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          setVisible(true)
          observer.disconnect()
        }
      },
      // Any pixel counts. A threshold of 0.15 cannot be met at all by a block taller than
      // about six times the viewport, which is a trap waiting for the next long section.
      { threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`${visible ? 'animate-fade-up' : 'opacity-0'} ${className ?? ''}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}
