'use client'

import Link from 'next/link'
import { useId, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/compress-image'
import { inputClass, primaryButton } from '@/lib/ui'
import { ALLOWED_COMMENT_IMAGE_MIME, MAX_COMMENT_IMAGE_BYTES } from '@/lib/upload'

import { uploadErrorMessage } from './errors'
import type { CommentWithAuthor } from './types'

const MAX_LENGTH = 5000

/** Mirrors the check in comments_before_insert() — a resource suggestion is a bare link. */
const LINK_ONLY = /^https?:\/\/\S+$/i

const COMMENT_TYPES: { value: CommentWithAuthor['comment_type']; label: string }[] = [
  { value: 'general', label: 'Comment' },
  { value: 'question', label: 'Question' },
  { value: 'resource_suggestion', label: 'Resource' },
]

export function Composer({
  placeholder,
  allowType,
  viewerId,
  onSubmit,
  onCancel,
  autoFocus,
}: {
  placeholder: string
  allowType: boolean
  viewerId: string
  onSubmit: (
    body: string,
    commentType: CommentWithAuthor['comment_type'],
    imageUrl: string | null
  ) => Promise<void>
  onCancel?: () => void
  autoFocus?: boolean
}) {
  const groupName = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [body, setBody] = useState('')
  const [commentType, setCommentType] = useState<CommentWithAuthor['comment_type']>('general')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // A resource suggestion is a link and nothing else, so the whole field becomes a URL
  // input and the image button goes away rather than failing at the database.
  const isResource = allowType && commentType === 'resource_suggestion'

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    if (!ALLOWED_COMMENT_IMAGE_MIME.includes(file.type)) {
      setError('Use a PNG, JPEG, or WebP image')
      return
    }
    if (file.size > MAX_COMMENT_IMAGE_BYTES) {
      setError('That image is too large (max 25MB)')
      return
    }

    setUploading(true)
    try {
      const { blob, extension } = await compressImage(file)
      const supabase = createClient()
      // Uploads are penned into a folder named after the uploader — the storage policy
      // rejects anything written outside it.
      const path = `${viewerId}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('comment-images')
        .upload(path, blob, { contentType: blob.type })

      if (uploadError) {
        setError(uploadErrorMessage(uploadError))
        return
      }
      const { data } = supabase.storage.from('comment-images').getPublicUrl(path)
      setImageUrl(data.publicUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process that image')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = body.trim()
    if (submitting || uploading) return
    if (!trimmed && !imageUrl) return

    if (isResource && !LINK_ONLY.test(trimmed)) {
      setError('Paste a single link starting with http:// or https://')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(trimmed, commentType, imageUrl)
      setBody('')
      setCommentType('general')
      setImageUrl(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      {isResource ? (
        <input
          type="url"
          inputMode="url"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="https://example.com/syllabus.pdf"
          aria-label="Link to the resource"
          className={inputClass}
        />
      ) : (
        <textarea
          autoFocus={autoFocus}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          maxLength={MAX_LENGTH}
          rows={allowType ? 3 : 2}
          aria-label={placeholder}
          className={inputClass}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            // An IME uses Enter to accept a candidate — committing the comment there would
            // post half-typed Devanagari. Shift+Enter stays a plain line break.
            if (e.nativeEvent.isComposing || e.shiftKey) return
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }}
        />
      )}

      {isResource && (
        <p className="text-sm text-zinc-400">
          Resources are links only — add a note as a regular comment.
        </p>
      )}

      {imageUrl && !isResource && (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element -- user upload on a Supabase storage host, kept out of images.remotePatterns */}
          <img
            src={imageUrl}
            alt="Attached preview"
            className="max-h-48 rounded-lg border border-black/8 dark:border-white/14.5"
          />
          <button
            type="button"
            onClick={() => setImageUrl(null)}
            aria-label="Remove image"
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {allowType && (
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Comment type</legend>
          {COMMENT_TYPES.map(({ value, label }) => {
            const isActive = commentType === value
            return (
              <div key={value} className="flex">
                <input
                  type="radio"
                  id={`${groupName}-${value}`}
                  name={groupName}
                  value={value}
                  checked={isActive}
                  onChange={() => setCommentType(value)}
                  className="peer sr-only"
                />
                <label
                  htmlFor={`${groupName}-${value}`}
                  // Tinted rather than filled: a solid accent pill would read as a second
                  // submit button sitting next to Post. Matches the liked state of LikeButton.
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background ${
                    isActive
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-black/8 text-zinc-600 hover:bg-black/4 dark:border-white/14.5 dark:text-zinc-400 dark:hover:bg-[#1a1a1a]'
                  }`}
                >
                  {label}
                </label>
              </div>
            )
          })}
        </fieldset>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-x-3 text-sm text-zinc-400">
          {!isResource && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_COMMENT_IMAGE_MIME.join(',')}
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || !!imageUrl}
                className="flex items-center gap-1 hover:text-zinc-950 disabled:pointer-events-none disabled:opacity-50 dark:hover:text-zinc-50"
              >
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Adding…' : 'Image'}
              </button>
            </>
          )}
          {!isResource && <span className="hidden sm:inline">Enter to post</span>}
          <span>{body.length}/{MAX_LENGTH}</span>
        </span>
        <div className="flex items-center gap-3">
          {onCancel && (
            <button type="button" onClick={onCancel} className="text-base text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || uploading || (!body.trim() && !imageUrl)}
            className={primaryButton('lg')}
          >
            {submitting ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-base text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  )
}

export function ComposerSignedOutHint() {
  return (
    <p className="text-base text-zinc-500 dark:text-zinc-400">
      <Link href="/login" className="underline hover:text-zinc-950 dark:hover:text-zinc-50">
        Log in
      </Link>{' '}
      to join the discussion.
    </p>
  )
}
