'use client'

import { useActionState, useState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { ThumbnailUpload } from '@/components/thumbnail-upload'
import { slugify } from '@/lib/slug'
import { inputClass, labelClass, selectClass } from '@/lib/ui'

import { BlogBodyEditor } from './blog-body-editor'
import type { ActionState } from './actions'

type PostDefaults = {
  title: string
  slug: string
  body: string
  thumbnailUrl: string
  creditedAuthorId: string
  isPublished: boolean
}

const EMPTY_DEFAULTS: PostDefaults = {
  title: '',
  slug: '',
  body: '',
  thumbnailUrl: '',
  creditedAuthorId: '',
  isPublished: false,
}

export function BlogPostForm({
  action,
  authors,
  defaults = EMPTY_DEFAULTS,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  authors: { id: string; name: string }[]
  defaults?: PostDefaults
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)
  const [title, setTitle] = useState(defaults.title)
  const [slug, setSlug] = useState(defaults.slug)
  const [slugTouched, setSlugTouched] = useState(Boolean(defaults.slug))
  const [body, setBody] = useState(defaults.body)

  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (!slugTouched) setSlug(slugify(e.target.value))
          }}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="slug" className={labelClass}>
          Slug
        </label>
        <input
          id="slug"
          name="slug"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true)
            setSlug(e.target.value)
          }}
          className={inputClass}
        />
      </div>

      <ThumbnailUpload name="thumbnail_url" defaultUrl={defaults.thumbnailUrl} />

      <div className="flex flex-col gap-1">
        <label htmlFor="credited_author_id" className={labelClass}>
          Credited author
        </label>
        <select
          id="credited_author_id"
          name="credited_author_id"
          defaultValue={defaults.creditedAuthorId}
          className={selectClass}
        >
          <option value="">None</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className={labelClass}>Body</label>
        <BlogBodyEditor content={defaults.body} onChangeHTML={setBody} />
        <input type="hidden" name="body" value={body} />
      </div>

      <div className="flex items-center gap-2">
        <input id="publish" name="publish" type="checkbox" defaultChecked={defaults.isPublished} className="h-4 w-4" />
        <label htmlFor="publish" className={labelClass}>
          Published
        </label>
      </div>

      <div>
        <SubmitButton pendingText="Saving…">Save post</SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
