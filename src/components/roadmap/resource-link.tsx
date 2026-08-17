import Link from 'next/link'

import { resolveResource } from '@/components/roadmap/appearance'
import type { RoadmapResource } from '@/lib/roadmaps'

/**
 * One link on a node. Which target it points at, and whether it should be linked at all, is
 * `resolveResource()`'s decision — this only renders the answer, so a new kind of resource
 * never reaches this file.
 */
export function ResourceLink({ resource }: { resource: RoadmapResource }) {
  const view = resolveResource(resource)
  if (!view) return null

  const className =
    'inline-flex items-center gap-1.5 text-sm underline decoration-current/30 underline-offset-2 hover:decoration-current'
  const icon = <view.icon className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />

  if (view.external) {
    return (
      <a href={view.href} target="_blank" rel="noopener noreferrer" className={className}>
        {icon}
        {view.label}
      </a>
    )
  }

  return (
    <Link href={view.href} className={className}>
      {icon}
      {view.label}
    </Link>
  )
}
