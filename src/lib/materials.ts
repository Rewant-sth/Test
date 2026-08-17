const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])

export function getFileKind(path: string | null | undefined): 'pdf' | 'image' | 'other' {
  if (!path) return 'other'
  const ext = path.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (ext && IMAGE_EXTENSIONS.has(ext)) return 'image'
  return 'other'
}
