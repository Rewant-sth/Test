'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import type { ActionState } from './actions'

export type QuestionFormValues = {
  id?: string
  exam_category_id?: string
  stem?: string
  options?: string[]
  correct_index?: number
  explanation?: string | null
  hint?: string | null
  source?: string | null
  rating?: number
  status?: string
}

export function QuestionForm({
  action,
  domains,
  values = {},
  submitLabel = 'Save question',
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  domains: { id: string; name: string }[]
  values?: QuestionFormValues
  submitLabel?: string
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <div className="flex flex-col gap-1">
        <label htmlFor="exam_category_id" className={labelClass}>Domain</label>
        <select
          id="exam_category_id"
          name="exam_category_id"
          required
          defaultValue={values.exam_category_id ?? ''}
          className={selectClass}
        >
          <option value="" disabled>Choose a domain</option>
          {domains.map((domain) => (
            <option key={domain.id} value={domain.id}>{domain.name}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="stem" className={labelClass}>Question</label>
        <textarea id="stem" name="stem" required rows={3} defaultValue={values.stem ?? ''} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="options" className={labelClass}>Options — one per line</label>
        <textarea
          id="options"
          name="options"
          required
          rows={4}
          defaultValue={(values.options ?? []).join('\n')}
          placeholder={'Workability\nCompressive strength\nDurability\nPermeability'}
          className={`${inputClass} font-mono text-sm`}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Two to six options. Blank lines are ignored.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="correct_number" className={labelClass}>Correct option number</label>
        <input
          id="correct_number"
          name="correct_number"
          type="number"
          min={1}
          max={6}
          required
          // 1-based to match how the options read on screen; stored 0-based.
          defaultValue={values.correct_index !== undefined ? values.correct_index + 1 : 1}
          className={`${inputClass} max-w-24`}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Counting the lines above from 1.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="explanation" className={labelClass}>
          Explanation <span className="font-normal text-zinc-400">(shown after answering)</span>
        </label>
        <textarea id="explanation" name="explanation" rows={3} defaultValue={values.explanation ?? ''} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="hint" className={labelClass}>
          Hint <span className="font-normal text-zinc-400">(nudge, not the answer)</span>
        </label>
        <input id="hint" name="hint" defaultValue={values.hint ?? ''} className={inputClass} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="source" className={labelClass}>Source</label>
          <input id="source" name="source" defaultValue={values.source ?? ''} placeholder="PSC 2081 Paper II" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="rating" className={labelClass}>Starting rating</label>
          <input id="rating" name="rating" type="number" min={400} max={2600} step={50} defaultValue={values.rating ?? 1200} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className={labelClass}>Status</label>
          <select id="status" name="status" defaultValue={values.status ?? 'draft'} className={selectClass}>
            <option value="draft">Draft — not playable</option>
            <option value="published">Published — in the arena</option>
            <option value="retired">Retired — kept, not served</option>
          </select>
        </div>
      </div>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        The starting rating is only a first guess; it is replaced by a measured value once the
        question has been answered a few dozen times.
      </p>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}

      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  )
}
