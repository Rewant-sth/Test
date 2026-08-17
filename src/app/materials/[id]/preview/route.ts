import { PDFDocument } from 'pdf-lib'

import { getFileKind } from '@/lib/materials'
import { createClient } from '@/lib/supabase/server'

/** How many pages a paid material gives away before the paywall. */
const PREVIEW_PAGE_COUNT = 3

/**
 * Streams a freshly-built PDF containing only the first few pages of a material.
 *
 * The point is that the bytes for the remaining pages never leave the server: the page
 * component renders this route's URL instead of the object's storage URL, so a paid
 * material's full file is not referenced anywhere in the delivered HTML.
 */
export async function GET(_request: Request, ctx: RouteContext<'/materials/[id]/preview'>) {
  const { id } = await ctx.params
  const supabase = await createClient()

  // RLS scopes this to published materials (or anything, for an admin), so an
  // unpublished id falls through to the 404 below rather than leaking a preview.
  const { data: material } = await supabase
    .from('materials')
    .select('storage_path, material_type')
    .eq('id', id)
    .single()

  if (!material?.storage_path) {
    return new Response('Not found', { status: 404 })
  }

  const isPdf =
    material.material_type === 'pdf' ||
    (material.material_type === 'notes' && getFileKind(material.storage_path) === 'pdf')

  if (!isPdf) {
    return new Response('No preview available', { status: 404 })
  }

  // Read through the storage API rather than the public URL, so this keeps working
  // unchanged if the bucket is made private later.
  const { data: file, error } = await supabase.storage.from('materials').download(material.storage_path)

  if (error || !file) {
    return new Response('Not found', { status: 404 })
  }

  let excerpt: Uint8Array
  try {
    const source = await PDFDocument.load(await file.arrayBuffer())
    const pageCount = Math.min(PREVIEW_PAGE_COUNT, source.getPageCount())

    const output = await PDFDocument.create()
    const pages = await output.copyPages(source, Array.from({ length: pageCount }, (_, i) => i))
    pages.forEach((page) => output.addPage(page))

    excerpt = await output.save()
  } catch {
    // Encrypted or malformed PDFs cannot be split; better no preview than a broken viewer.
    return new Response('No preview available', { status: 404 })
  }

  return new Response(excerpt as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(excerpt.byteLength),
      'Content-Disposition': 'inline; filename="preview.pdf"',
      // The excerpt only changes when the source file does, so let it sit in caches.
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  })
}
