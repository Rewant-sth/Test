// Ambient Himalayan skyline: three ranges in receding shades with a slow
// parallax drift — far layers move least. Decorative only.
export function FooterMotifs() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-x-0 bottom-0">
        <svg
          viewBox="0 0 1200 220"
          preserveAspectRatio="xMidYMax slice"
          className="h-44 w-full sm:h-56"
          fill="none"
        >
          {/* far range — lightest */}
          <g
            className="animate-skyline-drift text-accent/[0.06] dark:text-accent/[0.10]"
            style={{ animationDuration: '34s' }}
          >
            <path
              fill="currentColor"
              d="M0 220 L0 150 L80 75 L150 128 L225 45 L310 120 L390 68 L470 138 L550 58 L630 125 L710 82 L800 145 L880 62 L960 130 L1040 88 L1120 140 L1200 100 L1200 220 Z"
            />
          </g>

          {/* snow caps on the far range — a touch brighter than the rock */}
          <g
            className="animate-skyline-drift text-accent/[0.13] dark:text-accent/[0.20]"
            style={{ animationDuration: '34s' }}
          >
            <path
              fill="currentColor"
              d="M225 45 L250 79 L234 83 L219 73 L204 81 Z M550 58 L575 92 L559 96 L544 86 L529 94 Z M880 62 L905 96 L889 100 L874 90 L859 98 Z"
            />
          </g>

          {/* mid range */}
          <g
            className="animate-skyline-drift text-accent/[0.10] dark:text-accent/[0.15]"
            style={{ animationDuration: '24s' }}
          >
            <path
              fill="currentColor"
              d="M0 220 L0 175 L70 130 L160 178 L240 112 L330 172 L420 125 L510 178 L600 132 L690 180 L780 128 L870 175 L960 138 L1060 180 L1140 145 L1200 172 L1200 220 Z"
            />
          </g>

          {/* near ridge — darkest */}
          <g
            className="animate-skyline-drift text-accent/[0.16] dark:text-accent/[0.22]"
            style={{ animationDuration: '18s' }}
          >
            <path
              fill="currentColor"
              d="M0 220 L0 200 Q160 186 320 198 Q480 210 640 196 Q800 184 960 198 Q1090 208 1200 194 L1200 220 Z"
            />
          </g>
        </svg>
      </div>
    </div>
  )
}
