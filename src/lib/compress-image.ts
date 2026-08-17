/**
 * Downscales and re-encodes an image in the browser before it is uploaded.
 *
 * A phone camera JPEG is routinely 4000px wide and 4-6MB; inside a comment thread it is
 * displayed at a few hundred pixels. Shipping the original would cost every reader that
 * download. Re-encoding to WebP at a 1280px cap typically lands under 200KB with no
 * visible difference at the size it is actually shown.
 */

export const COMMENT_IMAGE_MAX_EDGE = 1280
const QUALITY = 0.82
/** Matches the file_size_limit on the comment-images bucket. */
const BUCKET_LIMIT_BYTES = 2 * 1024 * 1024

export type CompressedImage = {
  blob: Blob
  extension: string
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Decodes to something drawable. createImageBitmap is preferred because it is the only
 * path that applies EXIF orientation for us — without it, photos taken in portrait on a
 * phone come out sideways.
 */
async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
    } catch {
      // Falls through to the <img> path — Safari has historically rejected the options bag.
    }
  }

  const url = URL.createObjectURL(file)
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  try {
    await img.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('That file could not be read as an image')
  }
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => URL.revokeObjectURL(url),
  }
}

export async function compressImage(file: File): Promise<CompressedImage> {
  const { source, width, height, release } = await decode(file)

  try {
    const scale = Math.min(1, COMMENT_IMAGE_MAX_EDGE / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))

    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not process this image')
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)

    // toBlob silently falls back to PNG when a format is unsupported, so the returned
    // type — not the requested one — decides the extension.
    let blob = await toBlob(canvas, 'image/webp', QUALITY)
    if (!blob || blob.type !== 'image/webp') {
      blob = await toBlob(canvas, 'image/jpeg', QUALITY)
    }
    if (!blob) throw new Error('Your browser could not process this image')

    // Re-encoding can inflate an already-optimised small image. Keep the original then —
    // but only if it needs no resizing, is a format the bucket accepts, and still fits
    // under the bucket's own limit, so this shortcut can never cause a rejected upload.
    if (
      scale === 1 &&
      blob.size >= file.size &&
      file.size <= BUCKET_LIMIT_BYTES &&
      UPLOADABLE_TYPES.includes(file.type)
    ) {
      return { blob: file, extension: EXTENSION_BY_TYPE[file.type] }
    }

    return { blob, extension: blob.type === 'image/webp' ? 'webp' : 'jpg' }
  } finally {
    release()
  }
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}

const UPLOADABLE_TYPES = Object.keys(EXTENSION_BY_TYPE)
