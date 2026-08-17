export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const ALLOWED_IMAGE_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

/** Pre-compression ceiling. Everything is downscaled client-side to well under the
 *  comment-images bucket's own 2MB limit before it is uploaded. */
export const MAX_COMMENT_IMAGE_BYTES = 25 * 1024 * 1024
export const ALLOWED_COMMENT_IMAGE_MIME = ['image/png', 'image/jpeg', 'image/webp']

export const MAX_MATERIAL_FILE_BYTES = 50 * 1024 * 1024
export const ALLOWED_MATERIAL_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
