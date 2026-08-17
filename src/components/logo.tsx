const ACCENT = '#C81432'

// The mark: a peak (the "A" in Ace, and Nepal's mountains) crossed by a
// checkmark (exam passed) — both read at once inside a single stroke.
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="44" height="44" rx="12" fill={ACCENT} />
      <path
        d="M14 32 L24 14 L34 32"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 25.5 L21.5 30 L30.5 20.5"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <LogoMark size={size} />
      <span className="font-semibold text-zinc-950 dark:text-zinc-50" style={{ fontSize: size * 0.6 }}>
        <span className="font-bold">Ace</span>Loksewa
      </span>
    </span>
  )
}
