// Hero atmosphere: accent-tinted Himalayan ranges. Range fills are kept low
// because they stack — the layers land around 10% total, which reads as a tint
// rather than washing out the headline. Purely decorative.
export function HeroBackdrop() {
  return (
    <svg
      viewBox="0 0 1200 500"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {/* far range */}
      <path
        d="M0,320 L140,150 L260,280 L420,90 L580,260 L720,140 L860,290 L1000,110 L1140,240 L1200,200 L1200,500 L0,500 Z"
        className="fill-accent/[0.03]"
      />
      {/* snow caps on the three highest far peaks */}
      <path
        d="M420,90 L452,128 L432,133 L410,120 L392,130 L420,90 Z M1000,110 L1031,147 L1012,152 L991,139 L974,149 L1000,110 Z M720,140 L748,174 L731,178 L712,167 L697,176 L720,140 Z"
        className="fill-accent/[0.07]"
      />
      {/* mid range */}
      <path
        d="M0,380 L180,240 L340,360 L520,210 L680,340 L860,220 L1020,350 L1200,300 L1200,500 L0,500 Z"
        className="fill-accent/[0.035]"
      />
      {/* near range */}
      <path
        d="M0,430 L200,320 L380,420 L560,300 L740,430 L920,310 L1100,410 L1200,370 L1200,500 L0,500 Z"
        className="fill-accent/[0.045]"
      />
    </svg>
  )
}
