/**
 * The keyword chips above the vacancy list, and the roles highlighted on notice cards.
 *
 * Curated rather than derived. A "top terms" query over the corpus returns exactly what you
 * would expect from bureaucratic prose — "notice", "regarding", "class" — which are frequent
 * and useless to filter on. These are the words a candidate actually searches with: the post
 * they are applying for, the service it sits in, and the kind of notice it is.
 *
 * Every term here was checked against the mirror and returns results, so no chip is a dead
 * end. They are ordered by what a visitor is most likely to want, not by match count.
 *
 * The search covers `title` and `title_en` together, so an English chip still matches a row
 * whose translation has not been written yet whenever the Nepali happens to contain it — and
 * a visitor typing Devanagari gets the same behaviour without a separate Nepali chip list.
 */

export type VacancyKeyword = {
  /** Shown on the chip. */
  label: string
  /** What goes into the URL and the filter. Kept separate so a chip can read better than it
   *  searches, and stable because it is what a shared link carries. */
  term: string
}

export type VacancyKeywordGroup = {
  heading: string
  keywords: VacancyKeyword[]
}

export const VACANCY_KEYWORD_GROUPS: VacancyKeywordGroup[] = [
  {
    heading: 'Post',
    keywords: [
      { label: 'Kharidar', term: 'Kharidar' },
      { label: 'Nayab Subba', term: 'Nayab Subba' },
      { label: 'Section Officer', term: 'Section Officer' },
      { label: 'Engineer', term: 'Engineer' },
    ],
  },
  {
    heading: 'Service',
    keywords: [
      { label: 'Health', term: 'Health' },
      { label: 'Civil Service', term: 'Civil Service' },
      { label: 'Parliament', term: 'Parliament' },
    ],
  },
  {
    heading: 'Notice type',
    keywords: [
      { label: 'Promotion', term: 'Promotion' },
      { label: 'Open & inclusive', term: 'Inclusive' },
      { label: 'Technical', term: 'Technical' },
      { label: 'Non-gazetted', term: 'Non-gazetted' },
      { label: 'Amendment', term: 'Amendment' },
      { label: 'Examination', term: 'Examination' },
    ],
  },
]

export const VACANCY_KEYWORDS: VacancyKeyword[] = VACANCY_KEYWORD_GROUPS.flatMap(
  (group) => group.keywords
)

/** Lower-cased term -> the canonical term, so URL casing never decides whether a chip matches. */
const TERM_LOOKUP = new Map(VACANCY_KEYWORDS.map((k) => [k.term.toLowerCase(), k.term]))

/**
 * Reads the `?k=` parameter into a list of selected terms.
 *
 * Comma-separated in a single parameter rather than a repeated one, because the value has to
 * survive being handed to the pagination links as a plain string — and because the curated
 * terms contain no commas, so joining them is lossless.
 *
 * Anything not in the curated list is dropped. That is the reason these values can be
 * interpolated into a filter at all: they are never user text, only a lookup result.
 */
export function parseSelectedKeywords(raw: string | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const selected: string[] = []
  for (const part of raw.split(',')) {
    const canonical = TERM_LOOKUP.get(part.trim().toLowerCase())
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical)
      selected.push(canonical)
    }
  }
  return selected
}

/** Serialises back to the `?k=` form, or undefined when nothing is selected. */
export function serialiseKeywords(terms: string[]): string | undefined {
  return terms.length > 0 ? terms.join(',') : undefined
}

/**
 * The selected terms bucketed by the group they belong to.
 *
 * This is what gives the filter its shape: terms inside one group are alternatives (Kharidar
 * *or* Nayab Subba), while separate groups narrow each other (a Kharidar post *and* a
 * promotion notice). Treating every selection as one flat OR would make adding a second chip
 * always widen the result, which is the opposite of what picking two filters looks like it
 * should do.
 */
export function groupSelectedKeywords(selected: string[]): string[][] {
  const chosen = new Set(selected)
  return VACANCY_KEYWORD_GROUPS.map((group) =>
    group.keywords.filter((k) => chosen.has(k.term)).map((k) => k.term)
  ).filter((terms) => terms.length > 0)
}

/**
 * Post titles worth calling out on a notice card, longest first.
 *
 * Order is the whole trick: "Section Officer" has to be tested before "Officer", and "Nayab
 * Subba" before "Subba", or the shorter pattern claims the match and the badge says something
 * vaguer than the notice does.
 */
const ROLE_PATTERNS: string[] = [
  'Assistant Section Officer',
  'Section Officer',
  'Nayab Subba',
  'Kharidar',
  'Engineer',
  'Under Secretary',
  'Joint Secretary',
  'Secretary',
  'Officer',
]

/**
 * The post a notice is about, for the badge on the landing page.
 *
 * Deliberately conservative: it reads the stored English title and returns null when nothing
 * matches, because a card with no badge is fine and a card labelled with the wrong post is
 * not. Not every notice is about a single post — an amendment can cover several — so this is
 * a highlight, never a classification.
 */
export function detectRole(titleEn: string | null | undefined): string | null {
  if (!titleEn) return null
  const haystack = titleEn.toLowerCase()
  for (const role of ROLE_PATTERNS) {
    if (haystack.includes(role.toLowerCase())) return role
  }
  return null
}
