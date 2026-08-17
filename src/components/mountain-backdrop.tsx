// Decorative backdrop echoing the logo's peak motif. Purely atmospheric —
// aria-hidden, and the login card sits on an opaque background in front of it.
export function MountainBackdrop() {
  return (
    <svg
      viewBox="0 0 1200 500"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <path
        d="M0,320 L140,150 L260,280 L420,90 L580,260 L720,140 L860,290 L1000,110 L1140,240 L1200,200 L1200,500 L0,500 Z"
        className="fill-zinc-100 dark:fill-zinc-900"
      />
      <path
        d="M0,380 L180,240 L340,360 L520,210 L680,340 L860,220 L1020,350 L1200,300 L1200,500 L0,500 Z"
        className="fill-zinc-200 dark:fill-zinc-800"
      />
      <path
        d="M0,430 L200,320 L380,420 L560,300 L740,430 L920,310 L1100,410 L1200,370 L1200,500 L0,500 Z"
        className="fill-accent/10"
      />
    </svg>
  )
}
