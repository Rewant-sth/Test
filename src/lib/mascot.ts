/**
 * The Arena mascot: one sprite sheet, twelve poses.
 *
 * Built by `scripts/build-mascot-sprite.py` into `public/mascot/mascot.webp` — a 6x2 grid of
 * 256px cells. Poses are addressed by grid position rather than by separate files so that
 * changing pose is a CSS property change with no network request: the reaction to an answer
 * has to be instant, and twelve `<img>` sources would each arrive late the first time.
 *
 * The sprites keep a white background on purpose. The characters' white trainers are the same
 * value as the source background and connected to it, so cutting them out hollows the shoes —
 * see the script's docstring. They are shown on a white plate instead, which reads as a
 * sticker and works on a dark card.
 */

export const MASCOT_SHEET = '/mascot/mascot.webp'

const COLUMNS = 6
const ROWS = 2

/** [column, row] into the packed sheet, in the order the build script writes them. */
export const POSES = {
  idle: [0, 0],
  thinking: [1, 0],
  correct: [2, 0],
  wrong: [3, 0],
  streak: [4, 0],
  hint: [5, 0],
  hero: [0, 1],
  running: [1, 1],
  trophy: [2, 1],
  study: [3, 1],
  searching: [4, 1],
  champion: [5, 1],
} as const

export type Pose = keyof typeof POSES

/**
 * Background position for a pose, as percentages.
 *
 * With `background-size: 600% 200%`, a percentage position of p resolves to p% of
 * (sheet width − box width) — which for six columns is p% of five cells. So column c wants
 * c × 20%, and row r of two wants r × 100%.
 */
export function posePosition(pose: Pose): string {
  const [column, row] = POSES[pose]
  return `${(column * 100) / (COLUMNS - 1)}% ${(row * 100) / (ROWS - 1)}%`
}

export const SHEET_BACKGROUND_SIZE = `${COLUMNS * 100}% ${ROWS * 100}%`

/**
 * Sizes worth using. The source cell is 256px, so anything much above 160 renders soft on a
 * 2x screen — the cap is a property of the art, not a design preference.
 */
export const MASCOT_SIZES = { sm: 64, md: 88, lg: 120, xl: 160 } as const
export type MascotSize = keyof typeof MASCOT_SIZES
