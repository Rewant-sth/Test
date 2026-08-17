import { VACANCY_KEYWORD_GROUPS } from '@/lib/vacancy-keywords'

/**
 * Text with some of its words marked, the way somebody revising would mark them.
 *
 * The stripe is the site's accent rather than highlighter yellow, so a marked word belongs to
 * the same palette as everything else on the page. It is kept low-alpha for a reason: this
 * sits behind body text, and the accent at full strength against near-black is loud enough to
 * be read as an error state rather than as emphasis.
 *
 * The mark is a background *gradient* rather than a solid fill or an absolutely positioned
 * bar: `transparent` down to 55% and colour below it draws a stripe that sits across the
 * lower half of the glyphs, which is what a highlighter pen actually does. It also survives
 * wrapping — a phrase broken across two lines gets a stripe on both — where an absolutely
 * positioned element would draw one rectangle over the gap.
 *
 * `<mark>` is the right element: it means "marked for reference in another context", which is
 * exactly a search hit. Its default yellow is overridden, since the gradient is the fill.
 */

/** Escaped, because these become a regex and a term like "C++" would otherwise not compile. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const MARKER_CLASS =
  // Arbitrary properties rather than `bg-*`: the gradient is a background-image, and the
  // element's default background-colour has to be cleared separately or it shows through.
  '[background-color:transparent] text-inherit ' +
  'bg-[linear-gradient(transparent_55%,rgba(200,20,50,0.20)_55%)] ' +
  'dark:bg-[linear-gradient(transparent_55%,rgba(200,20,50,0.42)_55%)] ' +
  'rounded-[0.1em] px-[0.05em] font-medium'

export function HighlightText({
  text,
  terms,
  className,
}: {
  text: string | null | undefined
  terms: string[]
  className?: string
}) {
  if (!text) return null

  // Longest first, so "Section Officer" claims the match before "Officer" can take half of it.
  const cleaned = [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length
  )

  if (cleaned.length === 0) return <span className={className}>{text}</span>

  const pattern = new RegExp(`(${cleaned.map(escapeRegExp).join('|')})`, 'gi')
  // A single capture group means split() interleaves the matches into the result, so every
  // odd index is a hit and every even index is the text between hits.
  const parts = text.split(pattern)

  return (
    <span className={className}>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className={MARKER_CLASS}>
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </span>
  )
}

/** The post names, which are what someone scanning a notice board is looking for. */
const POST_TERMS = VACANCY_KEYWORD_GROUPS.find((g) => g.heading === 'Post')?.keywords ?? []

/**
 * Which words to mark on a notice when nobody has searched for anything.
 *
 * Only the post, and only when it appears. Marking every curated term would put four stripes
 * through a title that is already dense with them — "Non-gazetted", "Technical", "Promotion"
 * all show up constantly — and a page where everything is highlighted highlights nothing.
 */
export function postTermsIn(text: string | null | undefined): string[] {
  if (!text) return []
  const haystack = text.toLowerCase()
  return POST_TERMS.filter((k) => haystack.includes(k.term.toLowerCase())).map((k) => k.term)
}
