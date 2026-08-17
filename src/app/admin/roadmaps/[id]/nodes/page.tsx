import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronDown, ChevronUp, ExternalLink, FileText, Link2, Newspaper } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { CONTENT_FIELDS } from '@/lib/queries/roadmaps'
import { buildRoadmapTree, type RoadmapNode } from '@/lib/roadmaps'
import { createClient } from '@/lib/supabase/server'
import { cardClass } from '@/lib/ui'

import { AddNodeForm, AddResourceForm } from '../../node-forms'
import { deleteNode, deleteResource, moveNode } from '../../actions'

/**
 * The outline builder: stages down the page, topics under each stage, resources under each
 * node. Reordering is up/down buttons rather than drag-and-drop, so the whole thing stays
 * plain server forms that work before hydration — the same trade the rest of the panel makes.
 */
export default async function RoadmapNodesPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()

  const { data: roadmap } = await supabase
    .from('roadmaps')
    .select('id, slug, title, status, node_count')
    .eq('id', id)
    .maybeSingle()

  if (!roadmap) {
    notFound()
  }

  const [{ data: nodes }, { data: materials }, { data: posts }] = await Promise.all([
    // Nodes with their resources nested — one query, and no fetching every resource row in
    // the table only to throw away the ones belonging to other roadmaps.
    supabase
      .from('roadmap_nodes')
      .select(CONTENT_FIELDS)
      .eq('roadmap_id', id)
      .order('position', { ascending: true }),
    supabase.from('materials').select('id, title').eq('status', 'published').order('title'),
    supabase.from('blog_posts').select('id, title').not('published_at', 'is', null).order('title'),
  ])

  const stages = buildRoadmapTree(nodes ?? [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
            {roadmap.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {roadmap.node_count} {roadmap.node_count === 1 ? 'node' : 'nodes'} · {roadmap.status}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/roadmaps/${roadmap.slug}`}
            className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </Link>
          <Link
            href={`/admin/roadmaps/${id}/edit`}
            className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            Roadmap settings →
          </Link>
        </div>
      </div>

      <section className={`${cardClass} flex flex-col gap-2`}>
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Add a stage</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Stages are the numbered steps down the path. Topics hang off them.
        </p>
        <AddNodeForm
          roadmapId={id}
          placeholder="e.g. Build the foundation"
          defaultKind="stage"
          allowOptional={false}
        />
      </section>

      {stages.length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
          No stages yet. Add the first one above.
        </p>
      ) : (
        <ol className="flex flex-col gap-4">
          {stages.map((stage, index) => (
            <li key={stage.id} className="flex flex-col gap-3 rounded-xl border border-black/8 p-4 dark:border-white/14.5">
              <NodeHeader
                node={stage}
                roadmapId={id}
                index={index}
                total={stages.length}
                isStage
              />

              <div className="flex flex-col gap-3 border-l border-black/8 pl-4 dark:border-white/14.5">
                {stage.children.map((child, childIndex) => (
                  <div key={child.id} className="flex flex-col gap-2">
                    <NodeHeader
                      node={child}
                      roadmapId={id}
                      index={childIndex}
                      total={stage.children.length}
                    />
                    <ResourceList node={child} roadmapId={id} />
                    <AddResourceForm
                      roadmapId={id}
                      nodeId={child.id}
                      materials={materials ?? []}
                      posts={posts ?? []}
                    />
                  </div>
                ))}

                <AddNodeForm roadmapId={id} parentId={stage.id} placeholder="Add a topic to this stage" />
              </div>

              <div className="border-t border-black/8 pt-3 dark:border-white/14.5">
                <p className="mb-2 text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  Resources on the stage itself
                </p>
                <ResourceList node={stage} roadmapId={id} />
                <AddResourceForm
                  roadmapId={id}
                  nodeId={stage.id}
                  materials={materials ?? []}
                  posts={posts ?? []}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function NodeHeader({
  node,
  roadmapId,
  index,
  total,
  isStage = false,
}: {
  node: RoadmapNode
  roadmapId: string
  index: number
  total: number
  isStage?: boolean
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <span className={`font-medium text-zinc-950 dark:text-zinc-50 ${isStage ? 'text-lg' : ''}`}>
          {isStage && <span className="mr-2 text-zinc-400">{index + 1}.</span>}
          {node.title}
        </span>
        {node.kind === 'optional' && (
          <span className="ml-2 rounded-full bg-black/[.05] px-2 py-0.5 text-xs font-medium text-zinc-500 dark:bg-white/[.08] dark:text-zinc-400">
            Optional
          </span>
        )}
        {node.description && (
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{node.description}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <MoveButton
          nodeId={node.id}
          roadmapId={roadmapId}
          direction="up"
          disabled={index === 0}
        />
        <MoveButton
          nodeId={node.id}
          roadmapId={roadmapId}
          direction="down"
          disabled={index === total - 1}
        />
        <form action={deleteNode}>
          <input type="hidden" name="id" value={node.id} />
          <input type="hidden" name="roadmap_id" value={roadmapId} />
          <ConfirmDeleteButton
            confirmMessage={
              isStage
                ? `Delete “${node.title}” and every topic under it?`
                : `Delete “${node.title}”?`
            }
          >
            Delete
          </ConfirmDeleteButton>
        </form>
      </div>
    </div>
  )
}

function MoveButton({
  nodeId,
  roadmapId,
  direction,
  disabled,
}: {
  nodeId: string
  roadmapId: string
  direction: 'up' | 'down'
  disabled: boolean
}) {
  const Icon = direction === 'up' ? ChevronUp : ChevronDown

  return (
    <form action={moveNode}>
      <input type="hidden" name="id" value={nodeId} />
      <input type="hidden" name="roadmap_id" value={roadmapId} />
      <input type="hidden" name="direction" value={direction} />
      <button
        type="submit"
        disabled={disabled}
        aria-label={`Move ${direction}`}
        className="rounded-full p-1.5 text-zinc-500 transition-colors hover:bg-black/5 hover:text-zinc-950 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-white/8 dark:hover:text-zinc-50"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  )
}

function ResourceList({ node, roadmapId }: { node: RoadmapNode; roadmapId: string }) {
  if (node.resources.length === 0) return null

  return (
    <ul className="flex flex-col gap-1">
      {node.resources.map((resource) => {
        const Icon = resource.material ? FileText : resource.blog_post ? Newspaper : Link2
        const name =
          resource.label ?? resource.material?.title ?? resource.blog_post?.title ?? resource.url

        return (
          <li key={resource.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
              <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
              <span className="truncate">{name}</span>
            </span>
            <form action={deleteResource}>
              <input type="hidden" name="id" value={resource.id} />
              <input type="hidden" name="roadmap_id" value={roadmapId} />
              <button
                type="submit"
                className="shrink-0 text-xs text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
              >
                Remove
              </button>
            </form>
          </li>
        )
      })}
    </ul>
  )
}
