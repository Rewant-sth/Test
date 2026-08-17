/**
 * Bikram Sambat presentation.
 *
 * Note what is *not* here: any conversion between BS and AD. The commission publishes both
 * (`upload_date` and `upload_date_bs`), so both are stored as given and this module only
 * formats. That is on purpose — BS↔AD conversion needs a hand-maintained table of month
 * lengths per year, every library disagrees at the edges, and the one date we would compute
 * is the one date we already have from the source.
 */

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९']

/** Devanagari numerals. Applies to any string, so '2083-01-03' comes back fully converted. */
export function toNepaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => NEPALI_DIGITS[Number(digit)])
}

/** Index 0 is Baisakh, the first month of the Bikram Sambat year. */
const NEPALI_MONTHS = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
] as const

type BsParts = { year: number; month: number; day: number }

/** Parses upstream's 'YYYY-MM-DD'. Returns null for anything else rather than guessing. */
function parseBs(value: string | null | undefined): BsParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? '').trim())
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 32) return null

  return { year, month, day }
}

/**
 * '2083-01-03' → '२०८३ वैशाख ३'. The form the commission's own notices use, and the one
 * that reads as a date rather than as a serial number.
 */
export function formatNepaliDate(value: string | null | undefined): string | null {
  const parts = parseBs(value)
  if (!parts) return null

  return `${toNepaliDigits(parts.year)} ${NEPALI_MONTHS[parts.month - 1]} ${toNepaliDigits(parts.day)}`
}

/**
 * '2083-01-03' → '२०८३।०१।०३'. The danda separator, which is what appears inside notice
 * titles themselves. Kept zero-padded so a column of these lines up.
 */
export function formatNepaliDateNumeric(value: string | null | undefined): string | null {
  const parts = parseBs(value)
  if (!parts) return null

  const pad = (n: number) => toNepaliDigits(String(n).padStart(2, '0'))
  return `${toNepaliDigits(parts.year)}।${pad(parts.month)}।${pad(parts.day)}`
}

/**
 * The BS date when there is one, the Gregorian date otherwise.
 *
 * Every notice observed carries `upload_date_bs`, but the column is nullable and a date
 * missing from an alert is worse than a date in the wrong calendar.
 */
export function displayNoticeDate(
  uploadDateBs: string | null | undefined,
  uploadDate: string | null | undefined
): string | null {
  const nepali = formatNepaliDate(uploadDateBs)
  if (nepali) return nepali
  if (!uploadDate) return null

  return new Date(`${uploadDate}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
