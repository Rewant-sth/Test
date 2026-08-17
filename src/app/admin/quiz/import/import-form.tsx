'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import { importQuestions, type ActionState } from '../actions'

const EXAMPLE = `[
  {
    "stem": "The slump test measures which property of fresh concrete?",
    "options": ["Workability", "Strength", "Durability", "Permeability"],
    "correct_index": 0,
    "explanation": "It measures consistency and workability.",
    "hint": "It is done before the concrete sets.",
    "source": "PSC 2081 Paper II",
    "rating": 1000
  }
]`

export function ImportForm({ domains }: { domains: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState<ActionState, FormData>(importQuestions, null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="exam_category_id" className={labelClass}>Domain</label>
        <select id="exam_category_id" name="exam_category_id" required defaultValue="" className={selectClass}>
          <option value="" disabled>Choose a domain</option>
          {domains.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="json" className={labelClass}>JSON</label>
        <textarea
          id="json"
          name="json"
          required
          rows={16}
          placeholder={EXAMPLE}
          className={`${inputClass} font-mono text-xs`}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          An array of objects. <code>correct_index</code> is 0-based here — 0 is the first
          option. <code>explanation</code>, <code>hint</code>, <code>source</code> and{' '}
          <code>rating</code> are optional. Up to 500 at a time.
        </p>
      </div>

      {/* Said before the button, not after the fact: this is the surprising part. */}
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        Everything imports as a <strong>draft</strong>, whatever the file says, and the whole
        file is checked before any of it is written. Review, then publish — an import is the
        least-reviewed content on the site and the easiest place for a wrong answer to reach a
        hundred questions at once.
      </p>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}

      <SubmitButton>Import as drafts</SubmitButton>
    </form>
  )
}
