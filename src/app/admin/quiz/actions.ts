'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { tags } from '@/lib/cache-tags'
import { createClient } from '@/lib/supabase/server'

export type ActionState = { error: string } | null

/**
 * Options arrive as one per line, which is the fastest thing to type and to paste out of a
 * past paper. The correct answer is given as a 1-based position because that is how the form
 * labels them; it is stored 0-based.
 */
const questionSchema = z
  .object({
    examCategoryId: z.string().uuid('Pick a domain'),
    stem: z.string().trim().min(5, 'The question is too short').max(2000),
    options: z
      .string()
      .trim()
      .min(1, 'Add some options')
      .transform((value) => value.split('\n').map((line) => line.trim()).filter(Boolean))
      .refine((list) => list.length >= 2 && list.length <= 6, 'Between 2 and 6 options')
      .refine((list) => new Set(list).size === list.length, 'Two options are identical'),
    correctNumber: z.coerce.number().int().min(1, 'Say which option is correct'),
    explanation: z.string().trim().max(4000).optional().transform((v) => v || null),
    hint: z.string().trim().max(500).optional().transform((v) => v || null),
    source: z.string().trim().max(200).optional().transform((v) => v || null),
    rating: z.coerce.number().min(400).max(2600).default(1200),
    status: z.enum(['draft', 'published', 'retired']),
  })
  // Checked after the options have been split, so the message can name the real range.
  .refine((data) => data.correctNumber <= data.options.length, {
    message: 'The correct option number is beyond the list of options',
    path: ['correctNumber'],
  })

function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : undefined
}

function parse(formData: FormData) {
  return questionSchema.safeParse({
    examCategoryId: field(formData, 'exam_category_id'),
    stem: field(formData, 'stem'),
    options: field(formData, 'options'),
    correctNumber: field(formData, 'correct_number'),
    explanation: field(formData, 'explanation'),
    hint: field(formData, 'hint'),
    source: field(formData, 'source'),
    rating: field(formData, 'rating') ?? 1200,
    status: field(formData, 'status') ?? 'draft',
  })
}

export async function createQuestion(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()
  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase.from('quiz_questions').insert({
    exam_category_id: parsed.data.examCategoryId,
    stem: parsed.data.stem,
    options: parsed.data.options,
    correct_index: parsed.data.correctNumber - 1,
    explanation: parsed.data.explanation,
    hint: parsed.data.hint,
    source: parsed.data.source,
    rating: parsed.data.rating,
    status: parsed.data.status,
    created_by: admin.id,
  })

  if (error) return { error: error.message }

  updateTag(tags.quizQuestions)
  redirect('/admin/quiz')
}

export async function updateQuestion(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin()

  const id = field(formData, 'id')
  if (!id) return { error: 'Missing question' }

  const parsed = parse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase
    .from('quiz_questions')
    .update({
      exam_category_id: parsed.data.examCategoryId,
      stem: parsed.data.stem,
      options: parsed.data.options,
      correct_index: parsed.data.correctNumber - 1,
      explanation: parsed.data.explanation,
      hint: parsed.data.hint,
      source: parsed.data.source,
      // Rating is deliberately editable but rarely worth touching: after a few dozen answers
      // the measured value is better than any guess. Mostly useful for seeding a new question
      // near where it belongs so it reaches the right players sooner.
      rating: parsed.data.rating,
      status: parsed.data.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }

  updateTag(tags.quizQuestions)
  redirect('/admin/quiz')
}

/**
 * One row's status.
 *
 * The id and the target arrive together in a single `single` field as `<id>:<status>`, rather
 * than as separate `id` and `status` fields. That is not decoration: the row buttons now sit
 * inside the list's bulk-selection form, because a form nested inside another form is invalid
 * HTML and the browser silently drops the inner one. Sharing the outer form means the row
 * button would otherwise collide with the checkboxes' own `id` fields and with the bulk bar's
 * `status`, so it carries its own pair under a name nothing else uses.
 */
export async function setQuestionStatus(formData: FormData): Promise<void> {
  await requireAdmin()

  const [id, rawStatus] = String(formData.get('single') ?? '').split(':')
  if (!id) return
  const parsed = z.enum(['draft', 'published', 'retired']).safeParse(rawStatus)
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('quiz_questions')
    .update({ status: parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)

  updateTag(tags.quizQuestions)
}

/** One row, deleted. `single` for the same reason as above. */
export async function deleteQuestion(formData: FormData): Promise<void> {
  await requireAdmin()

  const id = String(formData.get('single') ?? '')
  if (!id) return

  const supabase = await createClient()
  await supabase.from('quiz_questions').delete().eq('id', id)

  updateTag(tags.quizQuestions)
}

/**
 * Bulk import, because a bank of any size is not going to be typed one form at a time.
 *
 * Everything lands as a draft regardless of what the file says. An import is the least
 * reviewed content on the site — pasted from a paper, or generated — and the one place where a
 * wrong answer would spread across a hundred questions at once. Publishing stays a deliberate
 * act.
 *
 * The whole file is validated before anything is written, so a typo in row 80 does not leave
 * 79 rows imported and the rest not.
 */
const importSchema = z.array(
  z.object({
    stem: z.string().trim().min(5).max(2000),
    options: z.array(z.string().trim().min(1)).min(2).max(6),
    // 0-based here: an import is written by someone reading this format, not by someone
    // reading the form's labels.
    correct_index: z.number().int().min(0),
    explanation: z.string().trim().max(4000).nullish(),
    hint: z.string().trim().max(500).nullish(),
    source: z.string().trim().max(200).nullish(),
    rating: z.number().min(400).max(2600).optional(),
  }).refine((row) => row.correct_index < row.options.length, {
    message: 'correct_index points past the end of options',
  })
).min(1, 'Nothing to import').max(500, 'Import at most 500 at a time')

export async function importQuestions(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin()

  const categoryId = field(formData, 'exam_category_id')
  if (!categoryId) return { error: 'Pick a domain' }

  let payload: unknown
  try {
    payload = JSON.parse((formData.get('json') as string) ?? '')
  } catch {
    return { error: 'That is not valid JSON' }
  }

  const parsed = importSchema.safeParse(payload)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = typeof issue.path[0] === 'number' ? ` (item ${issue.path[0] + 1})` : ''
    return { error: `${issue.message}${where}` }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('quiz_questions').insert(
    parsed.data.map((row) => ({
      exam_category_id: categoryId,
      stem: row.stem,
      options: row.options,
      correct_index: row.correct_index,
      explanation: row.explanation ?? null,
      hint: row.hint ?? null,
      source: row.source ?? null,
      rating: row.rating ?? 1200,
      status: 'draft' as const,
      created_by: admin.id,
    }))
  )

  if (error) return { error: error.message }

  updateTag(tags.quizQuestions)
  redirect('/admin/quiz?status=draft')
}

/**
 * Act on a selection.
 *
 * The single-question actions above are still the right shape for a one-off edit. These exist
 * because importing four hundred questions and then publishing them one click at a time is the
 * point where an admin stops using the tool and starts writing SQL by hand — and an admin
 * writing SQL by hand against a live bank is a worse outcome than any button.
 *
 * Ids arrive as repeated form fields, which is what an unstyled checkbox list submits, so the
 * selection needs no client JavaScript to travel.
 */
export async function bulkSetStatus(formData: FormData): Promise<void> {
  await requireAdmin()

  const ids = formData.getAll('id').map(String).filter(Boolean)
  const status = String(formData.get('status') ?? '')
  if (ids.length === 0 || !['draft', 'published', 'retired'].includes(status)) return

  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_bulk_question_status', {
    p_ids: ids,
    p_status: status,
  })
  if (error) throw new Error(error.message)

  updateTag(tags.quizQuestions)
  redirect(String(formData.get('back') ?? '/admin/quiz'))
}

/** File a selection under a subject, which is the only practical way subject_id ever gets set. */
export async function bulkSetSubject(formData: FormData): Promise<void> {
  await requireAdmin()

  const ids = formData.getAll('id').map(String).filter(Boolean)
  const raw = String(formData.get('subject_id') ?? '')
  if (ids.length === 0) return

  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_bulk_question_subject', {
    p_ids: ids,
    // Null means "unfile", which is a legitimate correction rather than a no-op — so the
    // empty option has to survive as null rather than be dropped from the payload.
    p_subject: raw || (null as unknown as string),
  })
  if (error) throw new Error(error.message)

  updateTag(tags.quizQuestions)
  redirect(String(formData.get('back') ?? '/admin/quiz'))
}
