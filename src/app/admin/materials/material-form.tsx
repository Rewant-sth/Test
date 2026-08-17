'use client'

import { useActionState, useState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { ThumbnailUpload } from '@/components/thumbnail-upload'
import { createClient } from '@/lib/supabase/client'
import { inputClass, labelClass, selectClass } from '@/lib/ui'
import { MAX_MATERIAL_FILE_BYTES, ALLOWED_MATERIAL_MIME } from '@/lib/upload'

import type { ActionState } from './actions'

type MaterialDefaults = {
  title: string
  description: string
  subjectId: string
  examCategoryId: string
  creditedAuthorId: string
  materialType: 'pdf' | 'notes' | 'link' | 'video_link'
  externalUrl: string
  storagePath: string
  thumbnailUrl: string
  yearApplicable: string
  isPaid: boolean
  price: string
  status: 'published' | 'archived'
}

const EMPTY_DEFAULTS: MaterialDefaults = {
  title: '',
  description: '',
  subjectId: '',
  examCategoryId: '',
  creditedAuthorId: '',
  materialType: 'pdf',
  externalUrl: '',
  storagePath: '',
  thumbnailUrl: '',
  yearApplicable: '',
  isPaid: false,
  price: '',
  status: 'published',
}

export function MaterialForm({
  categories,
  subjects,
  authors,
  action,
  defaults = EMPTY_DEFAULTS,
}: {
  categories: { id: string; name: string }[]
  subjects: { id: string; name: string; exam_category_id: string }[]
  authors: { id: string; name: string }[]
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults?: MaterialDefaults
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null)
  const [materialType, setMaterialType] = useState(defaults.materialType)
  const [examCategoryId, setExamCategoryId] = useState(defaults.examCategoryId)
  const [isPaid, setIsPaid] = useState(defaults.isPaid)
  const [storagePath, setStoragePath] = useState(defaults.storagePath)
  const [fileName, setFileName] = useState<string | null>(
    defaults.storagePath ? defaults.storagePath.split('/').pop() ?? null : null
  )
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const needsFile = materialType === 'pdf' || materialType === 'notes'
  const needsUrl = materialType === 'link' || materialType === 'video_link'
  const filteredSubjects = subjects.filter((s) => s.exam_category_id === examCategoryId)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadError(null)
    if (file.size > MAX_MATERIAL_FILE_BYTES) {
      setUploadError('File is too large (max 50MB)')
      return
    }
    if (!ALLOWED_MATERIAL_MIME.includes(file.type)) {
      setUploadError('Unsupported file type — use PDF, PNG, JPEG, or WebP')
      return
    }

    setUploading(true)
    const supabase = createClient()
    const path = `${crypto.randomUUID()}-${file.name}`
    const { error } = await supabase.storage.from('materials').upload(path, file)
    setUploading(false)

    if (error) {
      setUploadError(error.message)
      return
    }
    setStoragePath(path)
    setFileName(file.name)
  }

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <input type="hidden" name="previous_storage_path" value={defaults.storagePath} />

      <div className="flex flex-col gap-1">
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          defaultValue={defaults.title}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="description" className={labelClass}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={defaults.description}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="exam_category_id" className={labelClass}>
            Exam category
          </label>
          <select
            id="exam_category_id"
            name="exam_category_id"
            className={selectClass}
            value={examCategoryId}
            onChange={(e) => setExamCategoryId(e.target.value)}
          >
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="subject_id" className={labelClass}>
            Subject
          </label>
          <select
            id="subject_id"
            name="subject_id"
            className={selectClass}
            defaultValue={defaults.subjectId}
            disabled={!examCategoryId}
          >
            <option value="">None</option>
            {filteredSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="material_type" className={labelClass}>
          Material type
        </label>
        <select
          id="material_type"
          name="material_type"
          className={selectClass}
          value={materialType}
          onChange={(e) => setMaterialType(e.target.value as typeof materialType)}
        >
          <option value="pdf">PDF</option>
          <option value="notes">Notes (image/scan)</option>
          <option value="link">External link</option>
          <option value="video_link">Video link (YouTube/Drive)</option>
        </select>
      </div>

      {needsFile && (
        <div className="flex flex-col gap-1">
          <label htmlFor="file" className={labelClass}>
            File {fileName && <span className="text-zinc-400">— current: {fileName}</span>}
          </label>
          <input
            id="file"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className={inputClass}
          />
          <input type="hidden" name="storage_path" value={storagePath} />
          {uploading && <p className="text-sm text-zinc-500">Uploading…</p>}
          {uploadError && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {uploadError}
            </p>
          )}
        </div>
      )}

      {needsUrl && (
        <div className="flex flex-col gap-1">
          <label htmlFor="external_url" className={labelClass}>
            URL
          </label>
          <input
            id="external_url"
            name="external_url"
            type="url"
            placeholder="https://..."
            defaultValue={defaults.externalUrl}
            className={inputClass}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="year_applicable" className={labelClass}>
            Year applicable
          </label>
          <input
            id="year_applicable"
            name="year_applicable"
            type="number"
            min={2000}
            max={2100}
            defaultValue={defaults.yearApplicable}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className={labelClass}>
            Status
          </label>
          <select id="status" name="status" defaultValue={defaults.status} className={selectClass}>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="is_paid"
          name="is_paid"
          type="checkbox"
          checked={isPaid}
          onChange={(e) => setIsPaid(e.target.checked)}
          className="h-4 w-4"
        />
        <label htmlFor="is_paid" className={labelClass}>
          Paid material
        </label>
      </div>

      {isPaid && (
        <div className="flex flex-col gap-1">
          <label htmlFor="price" className={labelClass}>
            Price (NPR)
          </label>
          <input
            id="price"
            name="price"
            type="number"
            min={0}
            step="0.01"
            defaultValue={defaults.price}
            className={inputClass}
          />
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton pendingText="Saving…" disabled={uploading}>
          Save material
        </SubmitButton>
        {uploading && <span className="text-sm text-zinc-500">Waiting for upload to finish…</span>}
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
