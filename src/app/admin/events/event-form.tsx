'use client'

import { useActionState, useState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { ThumbnailUpload } from '@/components/thumbnail-upload'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import type { ActionState } from './actions'

export type EventDefaults = {
  title: string
  slug: string
  summary: string
  description: string
  posterUrl: string
  bannerUrl: string
  isOnline: boolean
  venue: string
  onlineUrl: string
  /** All datetimes are "YYYY-MM-DDTHH:mm" in Nepal time — see toNepalDateTimeLocal(). */
  startsAt: string
  endsAt: string
  registrationOpensAt: string
  registrationClosesAt: string
  capacity: string
  price: string
  paymentInstructions: string
  examCategoryId: string
  hostAuthorId: string
  status: 'draft' | 'published' | 'cancelled'
  isFeatured: boolean
}

export const EMPTY_EVENT_DEFAULTS: EventDefaults = {
  title: '',
  slug: '',
  summary: '',
  description: '',
  posterUrl: '',
  bannerUrl: '',
  isOnline: false,
  venue: '',
  onlineUrl: '',
  startsAt: '',
  endsAt: '',
  registrationOpensAt: '',
  registrationClosesAt: '',
  capacity: '',
  price: '',
  paymentInstructions: '',
  examCategoryId: '',
  hostAuthorId: '',
  status: 'draft',
  isFeatured: false,
}

export function EventForm({
  categories,
  authors,
  action,
  defaults = EMPTY_EVENT_DEFAULTS,
}: {
  categories: { id: string; name: string }[]
  authors: { id: string; name: string }[]
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults?: EventDefaults
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)
  const [isOnline, setIsOnline] = useState(defaults.isOnline)
  const [price, setPrice] = useState(defaults.price)

  const isPaid = Number(price) > 0

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <input type="hidden" name="previous_slug" value={defaults.slug} />

      <div className="flex flex-col gap-1">
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input id="title" name="title" required maxLength={200} defaultValue={defaults.title} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="slug" className={labelClass}>
          URL slug <span className="font-normal text-zinc-400">(leave blank to build it from the title)</span>
        </label>
        <input id="slug" name="slug" maxLength={80} defaultValue={defaults.slug} placeholder="mock-test-july-2026" className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="summary" className={labelClass}>
          Summary <span className="font-normal text-zinc-400">(one line, shown on cards)</span>
        </label>
        <input id="summary" name="summary" maxLength={300} defaultValue={defaults.summary} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="description" className={labelClass}>
          Description
        </label>
        <textarea id="description" name="description" rows={6} defaultValue={defaults.description} className={inputClass} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ThumbnailUpload
          name="poster_url"
          label="Poster (vertical)"
          shape="poster"
          hint="Portrait, roughly 4:5. Fills the event page and the cards on /events."
          defaultUrl={defaults.posterUrl}
        />
        <ThumbnailUpload
          name="banner_url"
          label="Banner (horizontal)"
          shape="wide"
          hint="Wide, roughly 16:9. Used for the landing-page highlight; falls back to the poster."
          defaultUrl={defaults.bannerUrl}
        />
      </div>

      <fieldset className="flex flex-col gap-4 rounded-lg border border-black/8 p-4 dark:border-white/14.5">
        <legend className={`${labelClass} px-1`}>Where</legend>

        <div className="flex items-center gap-2">
          <input
            id="is_online"
            name="is_online"
            type="checkbox"
            checked={isOnline}
            onChange={(e) => setIsOnline(e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="is_online" className={labelClass}>
            Online event
          </label>
        </div>

        {isOnline ? (
          <div className="flex flex-col gap-1">
            <label htmlFor="online_url" className={labelClass}>
              Joining link <span className="font-normal text-zinc-400">(shown only to registered participants)</span>
            </label>
            <input id="online_url" name="online_url" type="url" placeholder="https://meet.google.com/..." defaultValue={defaults.onlineUrl} className={inputClass} />
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label htmlFor="venue" className={labelClass}>
              Venue
            </label>
            <input id="venue" name="venue" maxLength={300} placeholder="Putalisadak, Kathmandu" defaultValue={defaults.venue} className={inputClass} />
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-lg border border-black/8 p-4 dark:border-white/14.5">
        <legend className={`${labelClass} px-1`}>When — Nepal time</legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="starts_at" className={labelClass}>
              Starts
            </label>
            <input id="starts_at" name="starts_at" type="datetime-local" required defaultValue={defaults.startsAt} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ends_at" className={labelClass}>
              Ends <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <input id="ends_at" name="ends_at" type="datetime-local" defaultValue={defaults.endsAt} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="registration_opens_at" className={labelClass}>
              Registration opens <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <input id="registration_opens_at" name="registration_opens_at" type="datetime-local" defaultValue={defaults.registrationOpensAt} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="registration_closes_at" className={labelClass}>
              Registration closes
            </label>
            <input id="registration_closes_at" name="registration_closes_at" type="datetime-local" defaultValue={defaults.registrationClosesAt} className={inputClass} />
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              Defaults to the start time if left blank.
            </span>
          </div>
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="capacity" className={labelClass}>
            Capacity <span className="font-normal text-zinc-400">(blank = unlimited)</span>
          </label>
          <input id="capacity" name="capacity" type="number" min={1} step={1} defaultValue={defaults.capacity} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="price" className={labelClass}>
            Price (NPR) <span className="font-normal text-zinc-400">(blank = free)</span>
          </label>
          <input
            id="price"
            name="price"
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {isPaid && (
        <div className="flex flex-col gap-1">
          <label htmlFor="payment_instructions" className={labelClass}>
            Payment instructions
          </label>
          <textarea
            id="payment_instructions"
            name="payment_instructions"
            rows={3}
            placeholder="eSewa 98XXXXXXXX, then send the receipt to…"
            defaultValue={defaults.paymentInstructions}
            className={inputClass}
          />
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            There is no payment gateway — mark each registration paid by hand on the participants page.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="exam_category_id" className={labelClass}>
            Exam category
          </label>
          <select id="exam_category_id" name="exam_category_id" defaultValue={defaults.examCategoryId} className={selectClass}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="host_author_id" className={labelClass}>
            Host
          </label>
          <select id="host_author_id" name="host_author_id" defaultValue={defaults.hostAuthorId} className={selectClass}>
            <option value="">None</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="status" className={labelClass}>
          Status
        </label>
        <select id="status" name="status" defaultValue={defaults.status} className={selectClass}>
          <option value="draft">Draft — hidden from visitors</option>
          <option value="published">Published</option>
          <option value="cancelled">Cancelled — visible, registration closed</option>
        </select>
      </div>

      <div className="flex items-start gap-2">
        <input
          id="is_featured"
          name="is_featured"
          type="checkbox"
          defaultChecked={defaults.isFeatured}
          className="mt-1 h-4 w-4"
        />
        <label htmlFor="is_featured" className={labelClass}>
          Highlight on the landing page
          <span className="block font-normal text-zinc-500 dark:text-zinc-400">
            Only one event holds this slot — turning it on here clears it everywhere else.
          </span>
        </label>
      </div>

      <div className="pt-2">
        <SubmitButton pendingText="Saving…">Save event</SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
