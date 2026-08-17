'use client'

import { useActionState, useEffect, useRef } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { inputClass, selectClass } from '@/lib/ui'

import { addNode, addResource, type ActionState } from './actions'

/**
 * The two "add" forms in the outline builder. Client components only so the field can be
 * cleared after a successful submit — everything else about them is a plain form posting to
 * a server action, which is what keeps the builder usable before hydration.
 */

export function AddNodeForm({
  roadmapId,
  parentId,
  placeholder,
  defaultKind = 'topic',
  allowOptional = true,
}: {
  roadmapId: string
  /** Absent for a stage on the spine; set for a topic under one. */
  parentId?: string
  placeholder: string
  defaultKind?: 'stage' | 'topic' | 'optional'
  allowOptional?: boolean
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(addNode, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state === null) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="roadmap_id" value={roadmapId} />
      {parentId && <input type="hidden" name="parent_id" value={parentId} />}
      {!allowOptional && <input type="hidden" name="kind" value={defaultKind} />}

      <div className="flex flex-wrap items-center gap-2">
        <input
          name="title"
          required
          maxLength={200}
          placeholder={placeholder}
          aria-label={placeholder}
          className={`${inputClass} min-w-0 flex-1 py-1.5 text-sm`}
        />

        {allowOptional && (
          <select
            name="kind"
            defaultValue={defaultKind}
            aria-label="Node type"
            className={`${selectClass} w-auto py-1.5 text-sm`}
          >
            <option value="topic">Topic</option>
            <option value="optional">Optional</option>
          </select>
        )}

        <SubmitButton
          pendingText="Adding…"
          className="rounded-full border border-black/8 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-60 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]"
        >
          Add
        </SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}

export function AddResourceForm({
  roadmapId,
  nodeId,
  materials,
  posts,
}: {
  roadmapId: string
  nodeId: string
  materials: { id: string; title: string }[]
  posts: { id: string; title: string }[]
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(addResource, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state === null) formRef.current?.reset()
  }, [state])

  const hasInternal = materials.length > 0 || posts.length > 0

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="roadmap_id" value={roadmapId} />
      <input type="hidden" name="node_id" value={nodeId} />

      <div className="flex flex-wrap items-center gap-2">
        {/* One control for both internal kinds: the value carries which table it came from,
            so the action does not have to guess between two half-filled selects. */}
        {hasInternal && (
          <select
            name="target"
            defaultValue=""
            aria-label="Link to existing content"
            className={`${selectClass} w-auto py-1.5 text-sm`}
          >
            <option value="">Link something else…</option>
            {materials.length > 0 && (
              <optgroup label="Materials">
                {materials.map((material) => (
                  <option key={material.id} value={`material:${material.id}`}>
                    {material.title}
                  </option>
                ))}
              </optgroup>
            )}
            {posts.length > 0 && (
              <optgroup label="Blog posts">
                {posts.map((post) => (
                  <option key={post.id} value={`blog:${post.id}`}>
                    {post.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        )}

        <input
          name="label"
          maxLength={200}
          placeholder="Label"
          aria-label="Resource label"
          className={`${inputClass} min-w-0 flex-1 py-1.5 text-sm`}
        />
        <input
          name="url"
          type="url"
          placeholder="https://…"
          aria-label="External link"
          className={`${inputClass} min-w-0 flex-1 py-1.5 text-sm`}
        />

        <SubmitButton
          pendingText="Adding…"
          className="rounded-full border border-black/8 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-60 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]"
        >
          Attach
        </SubmitButton>
      </div>

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {hasInternal
          ? 'Pick existing content, or paste a link with a label. A label left blank uses the linked item’s own title.'
          : 'Paste a link and give it a label. Materials and blog posts appear here once you publish some.'}
      </p>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  )
}
