'use client'

import { motion, useReducedMotion } from 'motion/react'

import {
  MASCOT_SHEET,
  MASCOT_SIZES,
  SHEET_BACKGROUND_SIZE,
  posePosition,
  type MascotSize,
  type Pose,
} from '@/lib/mascot'

/**
 * The mascot, on its plate.
 *
 * Two rules hold this together:
 *
 *   - the box is a fixed size, so a pose change can never move anything around it. Layout
 *     animation is what made the roadmap section twitch and shove the rest of the page about;
 *     nothing here animates anything but `transform` and `opacity`.
 *   - the pose still changes under `prefers-reduced-motion`. The pose is information — it is
 *     how the character says "that was right" — and only the springs and the bobbing stop.
 */
export function Mascot({
  pose,
  size = 'lg',
  bob = false,
  className,
  label,
}: {
  pose: Pose
  size?: MascotSize
  /** Gentle idle float. For a character that is waiting rather than reacting. */
  bob?: boolean
  className?: string
  /** Announce the pose to a screen reader. Omit where the character is pure decoration. */
  label?: string
}) {
  const reduceMotion = useReducedMotion()
  const px = MASCOT_SIZES[size]

  return (
    <div
      className={`relative shrink-0 ${className ?? ''}`}
      style={{ width: px, height: px }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <motion.div
        // Keyed on the pose so each change remounts and replays the entrance — otherwise a
        // second wrong answer in a row would sit there without reacting at all.
        key={pose}
        initial={reduceMotion ? false : { scale: 0.86 }}
        animate={
          reduceMotion
            ? { scale: 1 }
            : {
                scale: 1,
                y: bob ? [0, -5, 0] : 0,
                rotate: pose === 'wrong' ? [0, -5, 5, -3, 0] : 0,
              }
        }
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                scale: { type: 'spring', stiffness: 420, damping: 18 },
                rotate: { duration: 0.45 },
                y: bob
                  ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.2 },
              }
        }
        className="size-full rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_20px_-10px_rgba(0,0,0,0.35)] ring-1 ring-black/8 dark:ring-white/12"
        style={{
          backgroundImage: `url(${MASCOT_SHEET})`,
          backgroundSize: SHEET_BACKGROUND_SIZE,
          backgroundPosition: posePosition(pose),
          backgroundRepeat: 'no-repeat',
        }}
      />
    </div>
  )
}
