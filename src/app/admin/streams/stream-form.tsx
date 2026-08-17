'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import type { ActionState } from './actions'

const STATUS_OPTIONS = [
  { value: 'scheduled', label: 'Scheduled — counting down on the landing page' },
  { value: 'live', label: 'Live now — shown with a live badge' },
  { value: 'ended', label: 'Ended — hidden from the landing page' },
  { value: 'cancelled', label: 'Cancelled — hidden, link still works' },
]

export type StreamFormValues = {
  id?: string
  title?: string
  description?: string | null
  url?: string
  /** Already converted to a Nepal-time `datetime-local` string by the page. */
  starts_at_local?: string
  status?: string
  event_id?: string | null
}

export function StreamForm({
  action,
  events = [],
  values = {},
  submitLabel = 'Save stream',
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  /** Events this stream could be of, so the two are not announced twice. */
  events?: { id: string; title: string }[]
  values?: StreamFormValues
  submitLabel?: string
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <div className="flex flex-col gap-1">
        <label htmlFor="stream-title" className={labelClass}>
          Title
        </label>
        <input
          id="stream-title"
          name="title"
          required
          defaultValue={values.title ?? ''}
          placeholder="e.g. Kharidar mock test walkthrough"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="stream-url" className={labelClass}>
          YouTube link
        </label>
        <input
          id="stream-url"
          name="url"
          type="url"
          required
          defaultValue={values.url ?? ''}
          placeholder="https://www.youtube.com/watch?v=…"
          className={inputClass}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Paste whatever is in your address bar — a watch, live or youtu.be link all work. The
          thumbnail is picked up automatically when the link has a video in it.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="stream-starts" className={labelClass}>
            Starts at
          </label>
          <input
            id="stream-starts"
            name="starts_at"
            type="datetime-local"
            required
            defaultValue={values.starts_at_local ?? ''}
            className={inputClass}
          />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Nepal time.</p>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="stream-status" className={labelClass}>
            Status
          </label>
          <select
            id="stream-status"
            name="status"
            defaultValue={values.status ?? 'scheduled'}
            className={selectClass}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {events.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor="stream-event" className={labelClass}>
            Stream of which event?
          </label>
          <select
            id="stream-event"
            name="event_id"
            defaultValue={values.event_id ?? ''}
            className={selectClass}
          >
            <option value="">Not tied to an event</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Pick the event and the landing page shows one announcement instead of two — the
            event bar gets the live badge and the watch link.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="stream-description" className={labelClass}>
          Description
        </label>
        <textarea
          id="stream-description"
          name="description"
          rows={3}
          defaultValue={values.description ?? ''}
          placeholder="What the stream covers"
          className={inputClass}
        />
      </div>

      <div className="flex items-center gap-3">
        <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
        {state?.error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
      </div>
    </form>
  )
}
