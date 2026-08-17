import { Check, CircleDashed, ExternalLink, FileText, MinusCircle, Newspaper } from 'lucide-react'

import type { ProgressState, RoadmapResource } from '@/lib/roadmaps'

/**
 * How the domain's enums are drawn.
 *
 * Kept apart from `@/lib/roadmaps` so the domain stays free of lucide and Tailwind — it can
 * be reasoned about, and reused by anything that is not this UI, without dragging icons
 * along. Keyed by the same enums, so a new progress state is one row in each file rather
 * than an edit to the summariser, the control, the node fill and the legend.
 */
export const PROGRESS_APPEARANCE = {
  learning: {
    icon: CircleDashed,
    /** Fill for a node in this state. */
    node: 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-50',
    swatch: 'bg-amber-200 dark:bg-amber-900',
    strike: false,
  },
  done: {
    icon: Check,
    node: 'bg-emerald-200 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-50',
    swatch: 'bg-emerald-200 dark:bg-emerald-900',
    strike: false,
  },
  skipped: {
    icon: MinusCircle,
    node: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-500',
    swatch: 'bg-zinc-100 dark:bg-zinc-900',
    // Struck through rather than hidden: a skipped topic is still part of the path, and the
    // reader should be able to change their mind about it.
    strike: true,
  },
} as const satisfies Record<
  ProgressState,
  { icon: typeof Check; node: string; swatch: string; strike: boolean }
>

/** Fill for a node nobody has touched yet. */
export const UNTOUCHED_APPEARANCE = {
  stage: 'bg-amber-200 text-amber-950 dark:bg-amber-900/70 dark:text-amber-50',
  topic: 'bg-white text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50',
} as const

export type ResourceView = {
  href: string
  label: string
  icon: typeof FileText
  external: boolean
}

/**
 * What a resource links to. The database constraint guarantees exactly one target, so this
 * is three cases rather than a hierarchy of fallbacks — and a fourth kind of target later
 * is a fourth entry here, not another branch in the component.
 *
 * Returns null where the target exists but should not be linked: an unpublished material or
 * an unpublished post would send the reader to a page RLS will refuse them.
 */
export function resolveResource(resource: RoadmapResource): ResourceView | null {
  if (resource.material) {
    if (resource.material.status !== 'published') return null
    return {
      href: `/materials/${resource.material.id}`,
      label: resource.label ?? resource.material.title,
      icon: FileText,
      external: false,
    }
  }

  if (resource.blog_post) {
    if (!resource.blog_post.published_at) return null
    return {
      href: `/blog/${resource.blog_post.slug}`,
      label: resource.label ?? resource.blog_post.title,
      icon: Newspaper,
      external: false,
    }
  }

  if (resource.url && resource.label) {
    return { href: resource.url, label: resource.label, icon: ExternalLink, external: true }
  }

  return null
}
