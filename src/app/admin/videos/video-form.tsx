'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass } from '@/lib/ui'

import type { ActionState } from './actions'

export type VideoFormValues = {
  id?: string
  title?: string
  description?: string | null
  url?: string
  position?: number
}

export function VideoForm({
  action,
  values = {},
  submitLabel = 'Save video',
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  values?: VideoFormValues
  submitLabel?: string
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <div className="flex flex-col gap-1">
        <label htmlFor="video-title" className={labelClass}>
          Title
        </label>
        <input
          id="video-title"
          name="title"
          required
          defaultValue={values.title ?? ''}
          placeholder="e.g. Kharidar syllabus, explained end to end"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="video-url" className={labelClass}>
          YouTube link
        </label>
        <input
          id="video-url"
          name="url"
          type="url"
          required
          defaultValue={values.url ?? ''}
          placeholder="https://www.youtube.com/watch?v=…"
          className={inputClass}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          A watch, share, /live/ or /shorts/ link all work — paste whatever is in your address
          bar. The thumbnail is taken from it automatically.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="video-description" className={labelClass}>
          Description <span className="font-normal text-zinc-400">(optional)</span>
        </label>
        <textarea
          id="video-description"
          name="description"
          rows={3}
          defaultValue={values.description ?? ''}
          className={inputClass}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Only shown under the first, largest video.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="video-position" className={labelClass}>
          Order
        </label>
        <input
          id="video-position"
          name="position"
          type="number"
          min={0}
          step={1}
          defaultValue={values.position ?? 0}
          className={`${inputClass} max-w-32`}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Lower shows first, and the first one is the large card. Leave every video at 0 and
          they order themselves newest-first.
        </p>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  )
}
