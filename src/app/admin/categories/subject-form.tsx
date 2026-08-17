'use client'

import { useActionState, useRef, useEffect } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import { createSubject, type ActionState } from './actions'

export function SubjectForm({
  categories,
}: {
  categories: { id: string; name: string }[]
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(createSubject, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state === null) formRef.current?.reset()
  }, [state])

  if (categories.length === 0) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Add an exam category first before adding subjects.
      </p>
    )
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="subject-category" className={labelClass}>
          Exam category
        </label>
        <select
          id="subject-category"
          name="exam_category_id"
          required
          className={selectClass}
          defaultValue=""
        >
          <option value="" disabled>
            Select category
          </option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="subject-name" className={labelClass}>
          New subject
        </label>
        <input
          id="subject-name"
          name="name"
          required
          placeholder="e.g. General Knowledge"
          className={inputClass}
        />
      </div>
      <SubmitButton pendingText="Adding…">Add subject</SubmitButton>
      {state?.error && (
        <p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
