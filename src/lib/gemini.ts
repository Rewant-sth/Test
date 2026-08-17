/**
 * Gemini, used for exactly one thing: turning a commission notice title from Nepali into
 * English so the vacancy list is readable by someone who does not read Devanagari.
 *
 * A fetch wrapper rather than the SDK, for the same reason `./email` is one — the call is a
 * single POST, and the failure surface stays small enough to reason about. Server-only:
 * GEMINI_API_KEY has no NEXT_PUBLIC_ prefix, so importing this from a client component
 * breaks the build rather than shipping the key to a browser.
 *
 * Translation is never on a render path. Titles are translated once at ingest and stored,
 * so a page view is a database read and an outage here delays English rather than breaking
 * the page.
 */

import { z } from 'zod'

/**
 * Flash rather than Pro: these are one-line bureaucratic titles, the task is mechanical,
 * and the backlog is measured in hundreds of rows. Overridable so the model can be moved
 * without a deploy.
 */
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash'

const ENDPOINT = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

export function isTranslationConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY)
}

/**
 * Indexed objects rather than a bare array of strings.
 *
 * A model asked for "an array in the same order" will occasionally merge two similar items
 * or drop one, and a positional array gives no way to notice — every title after the gap
 * silently shifts onto the wrong notice. Carrying the index makes a dropped item a missing
 * key, which is detectable, so the worst case becomes "this one stays untranslated and is
 * retried next run" instead of "the whole batch is quietly mislabelled".
 */
const translationSchema = z.object({
  translations: z.array(
    z.object({
      index: z.number().int(),
      english: z.string(),
    })
  ),
})

/**
 * The response schema handed to Gemini itself. Structured output means the model is
 * constrained to this shape rather than asked politely for JSON, which removes the usual
 * "it wrapped the JSON in a code fence" failure.
 */
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    translations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          index: { type: 'INTEGER' },
          english: { type: 'STRING' },
        },
        required: ['index', 'english'],
      },
    },
  },
  required: ['translations'],
} as const

const SYSTEM_PROMPT = `You translate Nepali (Devanagari) public-notice titles from Nepal's Public Service Commission (लोक सेवा आयोग) into clear, natural English.

Rules:
- Translate meaning, not word order. The result should read as an English civil-service notice.
- Keep advertisement numbers, dates, and post counts exactly as given, but convert Devanagari digits to Western ones (२०८२ -> 2082).
- Keep Nepali proper nouns for offices and places in Roman transliteration (e.g. जलेश्‍वर -> Jaleshwar).
- Translate service, group and post names using standard Nepali civil-service English (e.g. रा.प.अनं. प्रथम श्रेणी -> Non-gazetted First Class, ना.सु. -> Nayab Subba, खरिदार -> Kharidar).
- Do not add commentary, notes, or anything the original does not say.
- Return one entry for every input index. Never merge or omit an entry.`

export type TranslationResult =
  | { ok: true; translations: Map<number, string> }
  | { ok: false; error: string }

/**
 * Translates a batch of titles. Returns a map keyed by the caller's array index, which may
 * be missing entries — the caller stores what came back and leaves the rest for next time.
 *
 * Keep batches modest (a few dozen). One request per title would be slow and rate-limited;
 * one request for hundreds risks the output being truncated by the token ceiling, and a
 * truncated structured response fails the parse and wastes the whole call.
 */
export async function translateNoticeTitles(titles: string[]): Promise<TranslationResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return { ok: false, error: 'GEMINI_API_KEY is not set' }
  if (titles.length === 0) return { ok: true, translations: new Map() }

  const payload = titles.map((title, index) => ({ index, nepali: title }))

  let response: Response
  try {
    response = await fetch(ENDPOINT(MODEL), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Header rather than ?key=, so the secret does not end up in a URL that gets logged.
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: JSON.stringify(payload) }],
          },
        ],
        generationConfig: {
          // Zero: this is a mechanical conversion, and two runs over the same title should
          // not produce two different English versions.
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }

  if (!response.ok) {
    let detail = `Gemini responded ${response.status}`
    try {
      const body = (await response.json()) as { error?: { message?: string } }
      if (body.error?.message) detail = body.error.message
    } catch {
      // keep the status-line fallback
    }
    return { ok: false, error: detail }
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    return { ok: false, error: 'Gemini returned a non-JSON body' }
  }

  const text = (body as { candidates?: { content?: { parts?: { text?: string }[] } }[] })
    ?.candidates?.[0]?.content?.parts?.[0]?.text

  if (!text) {
    // Also what a safety block looks like: a candidate with no parts. Treated as a failed
    // batch so it is retried rather than recorded as "translated to nothing".
    return { ok: false, error: 'Gemini returned no content' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Gemini output was not valid JSON' }
  }

  const result = translationSchema.safeParse(parsed)
  if (!result.success) {
    return { ok: false, error: `Unexpected translation shape: ${result.error.issues[0]?.message ?? 'unknown'}` }
  }

  const translations = new Map<number, string>()
  for (const entry of result.data.translations) {
    // Guard the index: a hallucinated one would otherwise write an English title onto a
    // notice that was never in this batch.
    if (entry.index < 0 || entry.index >= titles.length) continue
    const english = entry.english.trim()
    if (english) translations.set(entry.index, english)
  }

  return { ok: true, translations }
}


// ---------------------------------------------------------------------------------------
// The study assistant
// ---------------------------------------------------------------------------------------

const TUTOR_PROMPT = `You are a study assistant for candidates preparing for Nepal's Public Service Commission (Lok Sewa Aayog) examinations.

How to answer:
- Answer the question directly first, then explain why in two or three short paragraphs.
- Use the vocabulary of the Nepali civil service where it applies (rā.pa.anaṃ. classes, Kharidar, Nayab Subba, gazetted/non-gazetted).
- Show the working for anything numerical, step by step, with units.
- Keep it under about 250 words unless the question genuinely needs more.
- Plain prose. No markdown headings, no bullet lists unless enumerating a genuine list.

What not to do:
- Do not state current rates, quotas, vacancy numbers, deadlines, or who currently holds an office. These change, and a confident wrong answer about them is worse than none. Say the candidate should check the commission's own notice at psc.gov.np, and answer the parts you can.
- Do not invent a citation. If you are unsure which act or clause governs something, say which area of law it falls under instead of naming a section you are not certain of.
- If the question is not about exam preparation, say so briefly and stop.`

export type TutorResult = { ok: true; answer: string } | { ok: false; error: string }

/**
 * A single question, answered.
 *
 * Stateless on purpose: no conversation is stored, so nothing a candidate types is retained
 * beyond the request. It also keeps the prompt short, which is most of what keeps a model on
 * topic.
 *
 * The instructions above are as much about refusal as answering. A model asked for "the current
 * vacancy count for Kharidar" will happily produce a number, and a candidate who plans around
 * it is worse off than one who was told to go and read the notice.
 */
export async function askTutor(question: string): Promise<TutorResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return { ok: false, error: 'The assistant is not configured yet.' }

  const trimmed = question.trim()
  if (trimmed.length < 5) return { ok: false, error: 'Ask a fuller question.' }
  if (trimmed.length > 1000) return { ok: false, error: 'Please keep the question under 1000 characters.' }

  let response: Response
  try {
    response = await fetch(ENDPOINT(MODEL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: TUTOR_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: trimmed }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 800 },
      }),
      signal: AbortSignal.timeout(30_000),
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }

  if (!response.ok) {
    let detail = `The assistant responded ${response.status}`
    try {
      const body = (await response.json()) as { error?: { message?: string } }
      if (body.error?.message) detail = body.error.message
    } catch {
      // keep the status-line fallback
    }
    return { ok: false, error: detail }
  }

  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const answer = body?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()

  // A candidate with no parts is what a safety block looks like, so it is reported as a
  // refusal to answer rather than as an empty success.
  if (!answer) return { ok: false, error: 'The assistant had nothing to say to that.' }

  return { ok: true, answer }
}
