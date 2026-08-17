import { Lock } from 'lucide-react'

import { formatEventPrice } from '@/lib/events'

/**
 * What a reader sees where the paid stages begin.
 *
 * Carries `roadmap-node` for two reasons. It sits above the spine — the class is what makes
 * the card positioned, and without it the centre line paints straight through the middle of
 * the notice, since an absolutely positioned pseudo-element beats static content. And it
 * gives the notice the same hard border and offset shadow as the nodes, so it reads as part
 * of the path rather than a banner dropped on top of it.
 *
 * There is no checkout to send anybody to — money is collected however the site already
 * collects it and an admin grants access by hand, the same arrangement paid events use — so
 * this is an instruction, not a button. A "Buy now" leading nowhere would be worse.
 */
export function PremiumNotice({
  price,
  instructions,
  roadmapTitle,
  fromStart,
}: {
  price: number | null
  instructions: string | null
  roadmapTitle: string
  /** The paid section starts at the very first stage, so nothing on the page is free. */
  fromStart: boolean
}) {
  return (
    <div className="roadmap-node flex flex-col gap-3 rounded-lg bg-amber-100 px-4 py-3 text-amber-950 dark:bg-amber-950 dark:text-amber-50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          {fromStart ? 'Unlock this roadmap' : 'Unlock the rest of this roadmap'}
        </h3>
        {price !== null && (
          <span className="rounded-full border-2 border-current/70 px-2.5 py-0.5 text-sm font-bold">
            {formatEventPrice(price)}
          </span>
        )}
      </div>

      {/* The price is on the pill, so it is not repeated here. And "everything above is
          free" is a lie when the paid section starts at stage one, which is exactly how an
          admin marks a whole roadmap paid. */}
      <p className="text-sm opacity-85">
        {fromStart
          ? 'The stages below keep their titles so you can see what is covered — their notes and resources are what needs access.'
          : 'Everything above is free. The stages below keep their titles so you can see what is covered — their notes and resources are what needs access.'}
      </p>

      {instructions && (
        <div className="rounded-md bg-black/[.06] px-3 py-2 text-sm whitespace-pre-wrap dark:bg-black/25">
          {instructions}
        </div>
      )}

      <p className="sr-only">This applies to {roadmapTitle}.</p>
    </div>
  )
}
