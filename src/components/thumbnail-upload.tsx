'use client'

import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { MAX_IMAGE_BYTES, ALLOWED_IMAGE_MIME } from '@/lib/upload'
import { labelClass } from '@/lib/ui'

export function ThumbnailUpload({
  name,
  label = 'Thumbnail',
  hint,
  shape = 'wide',
  defaultUrl = '',
}: {
  name: string
  label?: string
  hint?: string
  /**
   * Preview framing, matched to where the image ends up: `square` for avatars,
   * `poster` for the portrait event posters, `wide` for card thumbnails.
   */
  shape?: 'wide' | 'square' | 'poster'
  defaultUrl?: string
}) {
  const frameClass =
    shape === 'square'
      ? 'aspect-square w-32'
      : shape === 'poster'
        ? 'aspect-[4/5] w-44'
        : 'aspect-video w-full max-w-xs'
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(defaultUrl)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image is too large (max 10MB)')
      return
    }
    if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
      setError('Unsupported image type — use PNG, JPEG, WebP, or GIF')
      return
    }

    setUploading(true)
    const supabase = createClient()
    const path = `${crypto.randomUUID()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('thumbnails').upload(path, file)
    setUploading(false)

    if (uploadError) {
      setError(uploadError.message)
      return
    }

    const { data } = supabase.storage.from('thumbnails').getPublicUrl(path)
    setUrl(data.publicUrl)
  }

  return (
    <div className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      {hint && <span className="text-sm text-zinc-500 dark:text-zinc-400">{hint}</span>}
      <input type="hidden" name={name} value={url} />
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_MIME.join(',')}
        onChange={handleFileChange}
        className="hidden"
      />

      {url ? (
        <div className={`relative overflow-hidden rounded-lg border border-black/8 dark:border-white/14.5 ${frameClass}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- admin-only preview of an already-uploaded storage object */}
          <img src={url} alt={`${label} preview`} className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => setUrl('')}
            aria-label={`Remove ${label.toLowerCase()}`}
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-black/14.5 text-center text-sm text-zinc-500 transition-colors hover:bg-black/4 disabled:pointer-events-none disabled:opacity-60 dark:border-white/14.5 dark:text-zinc-400 dark:hover:bg-white/6 ${frameClass}`}
        >
          <ImagePlus className="h-5 w-5" />
          {uploading ? 'Uploading…' : `Add ${label.toLowerCase()}`}
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
