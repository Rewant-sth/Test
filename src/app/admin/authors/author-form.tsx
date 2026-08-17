'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { ThumbnailUpload } from '@/components/thumbnail-upload'
import { inputClass, labelClass } from '@/lib/ui'

import type { ActionState } from './actions'

type AuthorDefaults = {
  name: string
  role: string
  bio: string
  avatarUrl: string
  posterUrl: string
  isFeatured: boolean
}

const EMPTY_DEFAULTS: AuthorDefaults = {
  name: '',
  role: '',
  bio: '',
  avatarUrl: '',
  posterUrl: '',
  isFeatured: false,
}

export function AuthorForm({
  action,
  defaults = EMPTY_DEFAULTS,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults?: AuthorDefaults
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <ThumbnailUpload
        name="avatar_url"
        label="Profile photo"
        hint="Square headshot — shown as a round avatar next to the name."
        shape="square"
        defaultUrl={defaults.avatarUrl}
      />

      <ThumbnailUpload
        name="poster_url"
        label="Poster"
        hint="Wide banner artwork for the landing page. Optional — falls back to a plain panel."
        defaultUrl={defaults.posterUrl}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="name" className={labelClass}>
          Name
        </label>
        <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="role" className={labelClass}>
          Role
        </label>
        <input
          id="role"
          name="role"
          placeholder="e.g. Content Writer, Curriculum Designer"
          defaultValue={defaults.role}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="bio" className={labelClass}>
          Bio
        </label>
        <textarea id="bio" name="bio" rows={4} defaultValue={defaults.bio} className={inputClass} />
      </div>

      <div className="flex items-center gap-2">
        <input
          id="is_featured"
          name="is_featured"
          type="checkbox"
          defaultChecked={defaults.isFeatured}
          className="h-4 w-4"
        />
        <label htmlFor="is_featured" className={labelClass}>
          Feature on the landing page
        </label>
      </div>

      <div>
        <SubmitButton pendingText="Saving…">Save author</SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
