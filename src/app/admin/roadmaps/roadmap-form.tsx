'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import type { ActionState } from './actions'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft — only visible to admins' },
  { value: 'published', label: 'Published — live on the site' },
  { value: 'archived', label: 'Archived — reachable by link, off the listing' },
]

export type RoadmapFormValues = {
  id?: string
  title?: string
  slug?: string
  summary?: string | null
  description?: string | null
  exam_category_id?: string | null
  status?: string
  sort_order?: number
  paid_from_position?: number | null
  price?: number | null
  payment_instructions?: string | null
}

export function RoadmapForm({
  action,
  categories,
  stages = [],
  values = {},
  submitLabel = 'Save roadmap',
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  categories: { id: string; name: string }[]
  /** The roadmap's stages, so the paid boundary is picked by name rather than counted. */
  stages?: { position: number; title: string }[]
  values?: RoadmapFormValues
  submitLabel?: string
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <div className="flex flex-col gap-1">
        <label htmlFor="roadmap-title" className={labelClass}>
          Title
        </label>
        <input
          id="roadmap-title"
          name="title"
          required
          defaultValue={values.title ?? ''}
          placeholder="e.g. Kharidar preparation from scratch"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="roadmap-slug" className={labelClass}>
          Slug
        </label>
        <input
          id="roadmap-slug"
          name="slug"
          defaultValue={values.slug ?? ''}
          placeholder="Left blank, this is built from the title"
          className={inputClass}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Changing this changes the public URL, and any link already shared will stop working.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="roadmap-summary" className={labelClass}>
          Summary
        </label>
        <input
          id="roadmap-summary"
          name="summary"
          maxLength={300}
          defaultValue={values.summary ?? ''}
          placeholder="One line for the card and the share preview"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="roadmap-description" className={labelClass}>
          Introduction
        </label>
        <textarea
          id="roadmap-description"
          name="description"
          rows={5}
          defaultValue={values.description ?? ''}
          placeholder="Who this path is for, and how long it usually takes"
          className={inputClass}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="roadmap-category" className={labelClass}>
            Exam category
          </label>
          <select
            id="roadmap-category"
            name="exam_category_id"
            defaultValue={values.exam_category_id ?? ''}
            className={selectClass}
          >
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="roadmap-status" className={labelClass}>
            Status
          </label>
          <select
            id="roadmap-status"
            name="status"
            defaultValue={values.status ?? 'draft'}
            className={selectClass}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="roadmap-order" className={labelClass}>
            Order on the roadmaps page
          </label>
          <input
            id="roadmap-order"
            name="sort_order"
            type="number"
            step="1"
            defaultValue={values.sort_order ?? 0}
            className={inputClass}
          />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Lower numbers come first. Nothing to do with the paid section.
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-4 rounded-xl border border-black/8 p-4 dark:border-white/14.5">
        <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Paid section
        </legend>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Leave the stage number blank and the whole roadmap is free. Set it to 2 and stages
          from the second onward are paid: their titles stay visible so people can see what
          they would get, but the notes and resources need access. You grant access by hand
          from the access page after somebody pays.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="roadmap-paid-from" className={labelClass}>
              Paid section starts at
            </label>
            {stages.length === 0 ? (
              <p className="rounded-md border border-dashed border-black/10 px-3 py-2.5 text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
                Add the stages first — then come back and choose where the paid part begins.
              </p>
            ) : (
              /* A list of the actual stages rather than a number to work out. The previous
                 version asked for a stage number next to an unrelated "listing order" box,
                 and the two were easy to mix up — which is exactly what happened. */
              <select
                id="roadmap-paid-from"
                name="paid_from_stage"
                defaultValue={
                  values.paid_from_position === null || values.paid_from_position === undefined
                    ? ''
                    : String(values.paid_from_position)
                }
                className={selectClass}
              >
                <option value="">Nothing — the whole roadmap is free</option>
                {stages.map((stage, index) => (
                  <option key={stage.position} value={stage.position}>
                    Stage {index + 1}: {stage.title}
                    {index === 0 ? ' (everything is paid)' : ''}
                  </option>
                ))}
              </select>
            )}
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              That stage and everything after it needs access.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="roadmap-price" className={labelClass}>
              Price (NPR)
            </label>
            <input
              id="roadmap-price"
              name="price"
              type="number"
              min={0}
              step="1"
              defaultValue={values.price ?? ''}
              placeholder="e.g. 500"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="roadmap-payment" className={labelClass}>
            How to pay
          </label>
          <textarea
            id="roadmap-payment"
            name="payment_instructions"
            rows={3}
            defaultValue={values.payment_instructions ?? ''}
            placeholder="eSewa / Khalti number, bank details, or who to contact"
            className={inputClass}
          />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Shown to readers where the locked stages begin.
          </p>
        </div>
      </fieldset>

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
