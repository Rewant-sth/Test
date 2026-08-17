// text-base rather than text-sm: 16px is the standard control size, and it also
// stops iOS Safari from zooming the viewport when a field takes focus.
export const inputClass =
  'w-full rounded-md border border-black/8 px-3 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950'

// Same shape as inputClass, but with the horizontal padding split so the right side can
// clear the custom chevron drawn by `.select-field` (see globals.css). Written out in full
// rather than composed from inputClass, because `px-3` and `pr-11` would collide and the
// winner would depend on stylesheet order rather than intent.
export const selectClass =
  'select-field w-full rounded-md border border-black/8 py-2.5 pr-11 pl-3 text-base dark:border-white/14.5 dark:bg-zinc-950'

export const labelClass = 'text-sm font-medium text-zinc-700 dark:text-zinc-300'

export const cardClass =
  'rounded-xl border border-black/8 bg-white p-6 dark:border-white/14.5 dark:bg-zinc-900'

// Sizing lives apart from the colour tokens so a call site can pick a size instead of
// appending one. Appending never reliably worked: `${primaryButtonClass} text-base` keeps
// rendering at text-sm, because Tailwind resolves a conflict by the order the utilities sit
// in the stylesheet, not the order they appear in the string.
export const buttonSizes = {
  sm: 'px-4 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2 text-base',
  xl: 'px-6 py-3 text-base',
  // Reserved for a page's single most important action — currently the event register
  // controls, which are the only place a call to action has to win against a poster.
  '2xl': 'px-8 py-4 text-lg',
} as const

export type ButtonSize = keyof typeof buttonSizes

const primaryButtonBase =
  'rounded-full bg-accent font-medium text-accent-foreground transition-colors hover:bg-[var(--accent-hover)] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background'

export const primaryButtonClass = `${primaryButtonBase} ${buttonSizes.md}`

export function primaryButton(size: ButtonSize = 'md'): string {
  return `${primaryButtonBase} ${buttonSizes[size]}`
}

export const secondaryButtonClass =
  'rounded-full border border-black/8 px-4 py-2 text-sm font-medium transition-colors hover:bg-black/4 disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:border-white/14.5 dark:hover:bg-[#1a1a1a]'

export const dangerButtonClass =
  'rounded-full border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950'
