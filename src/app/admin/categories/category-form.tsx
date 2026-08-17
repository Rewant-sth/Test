'use client'

import { useActionState, useRef, useEffect } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass } from '@/lib/ui'

import { createCategory, type ActionState } from './actions'

export function CategoryForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(createCategory, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state === null) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="category-name" className={labelClass}>
          New exam category
        </label>
        <input
          id="category-name"
          name="name"
          required
          placeholder="e.g. Kharidar"
          className={inputClass}
        />
      </div>
      <SubmitButton pendingText="Adding…">Add category</SubmitButton>
      {state?.error && (
        <p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
