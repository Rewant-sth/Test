import { Suspense } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Download, ExternalLink, TriangleAlert } from 'lucide-react'
import { notFound } from 'next/navigation'

import { AuthorByline } from '@/components/author-byline'
import { CommentSection } from '@/components/comments/comment-section'
import { LikeButton } from '@/components/like-button'
import { PdfViewer } from '@/components/pdf-viewer'
import { ShareButton } from '@/components/share-button'
import { getCurrentProfile } from '@/lib/auth'
import { getCommentsForTarget } from '@/lib/comments'
import { getFileKind } from '@/lib/materials'
import {
  getCurrentYear,
  getPublishedMaterial,
  getPublishedMaterialIds,
} from '@/lib/queries/materials'
import { NO_SUCH_ID, orPlaceholder } from '@/lib/static-params'
import { toShareDescription } from '@/lib/site'
import { cardClass, secondaryButtonClass } from '@/lib/ui'
import { createPublicClient } from '@/lib/supabase/public'
import { createClient } from '@/lib/supabase/server'

const TYPE_LABEL: Record<string, string> = {
  pdf: 'PDF',
  notes: 'Notes',
  link: 'External link',
  video_link: 'Video',
}

/** Every published material gets a static shell at build time. */
export async function generateStaticParams() {
  const ids = await getPublishedMaterialIds()
  return orPlaceholder(
    ids.map((id) => ({ id })),
    { id: NO_SUCH_ID }
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const material = await getPublishedMaterial(id)

  if (!material) return {}

  const description = toShareDescription(
    material.description,
    'Study material for Lok Sewa Aayog exam preparation.'
  )
  // thumbnail_url is an absolute Supabase storage URL, so metadataBase leaves it alone.
  const images = material.thumbnail_url ? [material.thumbnail_url] : undefined

  return {
    title: material.title,
    description,
    openGraph: {
      type: 'article',
      title: material.title,
      description,
      url: `/materials/${id}`,
      images,
    },
    twitter: {
      card: images ? 'summary_large_image' : 'summary',
      title: material.title,
      description,
      images,
    },
  }
}

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // Published materials come from the cache and prerender. A draft is admin-only, so it
  // never enters a shared cache entry and takes the session path instead.
  const material = await getPublishedMaterial(id)
  if (!material) {
    return (
      <Suspense fallback={null}>
        <UnpublishedMaterial id={id} />
      </Suspense>
    )
  }

  return <MaterialView material={material} />
}

async function UnpublishedMaterial({ id }: { id: string }) {
  const supabase = await createClient()
  const { data: material } = await supabase
    .from('materials')
    .select('*, exam_category:exam_categories(name), subject:subjects(name), credited_author:authors(name, role, avatar_url)')
    .eq('id', id)
    .maybeSingle()

  if (!material) {
    notFound()
  }

  return <MaterialView material={material} />
}

type Material = NonNullable<Awaited<ReturnType<typeof getPublishedMaterial>>>

async function MaterialView({ material }: { material: Material }) {
  const id = material.id
  const currentYear = await getCurrentYear()
  const isStale = material.year_applicable !== null && material.year_applicable < currentYear

  let downloadUrl: string | null = material.external_url
  if (!downloadUrl && material.storage_path) {
    // Pure string building against the storage host — no request, no session needed.
    downloadUrl = createPublicClient()
      .storage.from('materials')
      .getPublicUrl(material.storage_path).data.publicUrl
  }

  const gatedByPayment = material.is_paid // Phase 3: payment gating not implemented yet
  const fileKind = getFileKind(material.storage_path)
  const isPdf = material.material_type === 'pdf' || (material.material_type === 'notes' && fileKind === 'pdf')
  const showPdfViewer = !gatedByPayment && downloadUrl && isPdf
  // Paid PDFs get a server-built excerpt instead. `downloadUrl` is deliberately not passed
  // to any client component below, so the full file is never referenced in the HTML.
  const showPaidPreview = gatedByPayment && Boolean(material.storage_path) && isPdf
  const showImage = !gatedByPayment && downloadUrl && material.material_type === 'notes' && fileKind === 'image'
  const showLinkButton = !gatedByPayment && downloadUrl && !showPdfViewer && !showImage

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/materials" className="flex items-center gap-1.5 text-base text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
        <ArrowLeft className="h-4 w-4" />
        All materials
      </Link>

      {material.thumbnail_url && (
        <Image
          src={material.thumbnail_url}
          alt=""
          width={1536}
          height={864}
          sizes="(min-width: 768px) 48rem, 100vw"
          priority
          className="aspect-video w-full rounded-xl object-cover"
        />
      )}

      <div className={cardClass}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {TYPE_LABEL[material.material_type]}
          </span>
          {material.exam_category && (
            <span className="text-sm text-zinc-400">{material.exam_category.name}</span>
          )}
          {material.subject && <span className="text-sm text-zinc-400">· {material.subject.name}</span>}
        </div>

        <h1 className="mt-2 text-3xl font-semibold break-words text-zinc-950 sm:text-4xl dark:text-zinc-50">{material.title}</h1>

        {isStale && (
          <p className="mt-2 flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-base text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <TriangleAlert className="h-4 w-4 shrink-0" />
            This material is tagged for {material.year_applicable} and may not reflect the current exam syllabus.
          </p>
        )}

        {material.description && (
          <p className="mt-3 text-zinc-700 dark:text-zinc-300">{material.description}</p>
        )}

        {material.credited_author && (
          <div className="mt-4">
            <AuthorByline
              name={material.credited_author.name}
              role={material.credited_author.role}
              avatarUrl={material.credited_author.avatar_url}
            />
          </div>
        )}

        {gatedByPayment && (
          <p className="mt-4 text-base text-zinc-500 dark:text-zinc-400">
            {showPaidPreview
              ? `The first 3 pages are free to read below. Full access to this material costs NPR ${material.price} — payment support is coming soon.`
              : `This is a paid material (NPR ${material.price}). Payment support is coming soon.`}
          </p>
        )}

        {!gatedByPayment && !showPdfViewer && !showImage && !showLinkButton && (
          <p className="mt-4 text-base text-zinc-500 dark:text-zinc-400">No file attached yet.</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {showLinkButton && (
            <a href={downloadUrl!} target="_blank" rel="noopener noreferrer" className={`${secondaryButtonClass} inline-flex items-center gap-2`}>
              {material.material_type === 'video_link' || material.material_type === 'link' ? (
                <>
                  <ExternalLink className="h-4 w-4" />
                  Open link
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download
                </>
              )}
            </a>
          )}
          {/* Whether you have liked this, and the live count, are both per-request. */}
          <Suspense fallback={<LikeButtonPlaceholder count={material.like_count} />}>
            <ViewerLikeButton materialId={id} fallbackCount={material.like_count} />
          </Suspense>
          <ShareButton title={material.title} />
        </div>
      </div>

      {showPdfViewer && <PdfViewer url={downloadUrl!} title={material.title} />}
      {showPaidPreview && (
        <div className="flex flex-col gap-3">
          <PdfViewer url={`/materials/${id}/preview`} title={material.title} variant="preview" />
          <p className="text-center text-base text-zinc-500 dark:text-zinc-400">
            You&apos;re reading a 3-page preview. The rest unlocks once payment support ships.
          </p>
        </div>
      )}
      {showImage && (
        <Image
          src={downloadUrl!}
          alt={material.title}
          width={1024}
          height={1024}
          sizes="(min-width: 768px) 48rem, 100vw"
          className="h-auto w-full rounded-xl border border-black/8 dark:border-white/14.5"
        />
      )}

      {/* Comments carry per-viewer state (who upvoted what, whether you can moderate). */}
      <Suspense fallback={<CommentsSkeleton />}>
        <Comments materialId={id} />
      </Suspense>
    </div>
  )
}

async function ViewerLikeButton({
  materialId,
  fallbackCount,
}: {
  materialId: string
  fallbackCount: number
}) {
  const profile = await getCurrentProfile()
  const supabase = await createClient()

  // RLS limits the like row to the current user, so it answers "have I liked this?". The
  // count is re-read here rather than taken from the cached material row, which would
  // otherwise show a total that lags behind by the material's cache lifetime.
  const [{ data: existingLike }, { data: counts }] = await Promise.all([
    profile
      ? supabase
          .from('material_likes')
          .select('material_id')
          .eq('material_id', materialId)
          .eq('user_id', profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from('materials').select('like_count').eq('id', materialId).maybeSingle(),
  ])

  return (
    <LikeButton
      materialId={materialId}
      initialLikeCount={counts?.like_count ?? fallbackCount}
      initialLiked={Boolean(existingLike)}
      canLike={Boolean(profile)}
    />
  )
}

function LikeButtonPlaceholder({ count }: { count: number }) {
  return (
    <LikeButton materialId="" initialLikeCount={count} initialLiked={false} canLike={false} />
  )
}

async function Comments({ materialId }: { materialId: string }) {
  const profile = await getCurrentProfile()
  const { comments, upvotedIds } = await getCommentsForTarget(
    'material',
    materialId,
    profile?.id ?? null
  )

  return (
    <CommentSection
      targetType="material"
      targetId={materialId}
      initialComments={comments}
      initialUpvotedIds={upvotedIds}
      viewer={
        profile
          ? {
              id: profile.id,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              isAdmin: profile.role === 'admin',
            }
          : null
      }
    />
  )
}

function CommentsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden="true">
      <div className="h-6 w-32 rounded bg-black/[.06] dark:bg-white/[.08]" />
      <div className="h-24 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
    </div>
  )
}
