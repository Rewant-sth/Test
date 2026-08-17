import { requireAdminPage } from '@/lib/auth'
import { cardClass, dangerButtonClass, secondaryButtonClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { resolveFlag, deleteFlaggedComment, promoteToMaterial } from './actions'

async function resolveTargetTitles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  items: { target_type: 'material' | 'blog_post'; target_id: string }[]
) {
  const materialIds = items.filter((i) => i.target_type === 'material').map((i) => i.target_id)
  const blogIds = items.filter((i) => i.target_type === 'blog_post').map((i) => i.target_id)

  const [{ data: materials }, { data: posts }] = await Promise.all([
    materialIds.length
      ? supabase.from('materials').select('id, title').in('id', materialIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    blogIds.length
      ? supabase.from('blog_posts').select('id, title').in('id', blogIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ])

  const titleById = new Map<string, string>()
  for (const m of materials ?? []) titleById.set(m.id, m.title)
  for (const p of posts ?? []) titleById.set(p.id, p.title)
  return titleById
}

export default async function AdminCommentsPage() {
  await requireAdminPage()

  const supabase = await createClient()

  const { data: flags } = await supabase
    .from('comment_flags')
    .select(
      'id, reason, created_at, comment_id, reporter:profiles!comment_flags_reporter_id_fkey(display_name), comment:comments(id, body, image_url, target_type, target_id, author:profiles!comments_author_id_fkey(display_name))'
    )
    .is('resolved_at', null)
    .order('created_at', { ascending: false })

  const { data: suggestions } = await supabase
    .from('comments')
    .select('id, body, target_type, target_id, created_at, author:profiles!comments_author_id_fkey(display_name)')
    .eq('comment_type', 'resource_suggestion')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(30)

  const titleById = await resolveTargetTitles(supabase, [
    ...(flags ?? []).filter((f) => f.comment).map((f) => f.comment!),
    ...(suggestions ?? []),
  ])

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
          Flagged comments {flags && flags.length > 0 && <span className="text-zinc-400">({flags.length})</span>}
        </h1>
        {(flags ?? []).length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No unresolved reports. 🎉</p>
        )}
        {(flags ?? []).map((flag) =>
          flag.comment ? (
            <div key={flag.id} className={cardClass}>
              <p className="text-sm text-zinc-400">
                On <span className="font-medium">{titleById.get(flag.comment.target_id) ?? 'unknown'}</span> · reported by{' '}
                {flag.reporter?.display_name ?? 'a user'}
              </p>
              <p className="mt-2 text-sm text-zinc-800 dark:text-zinc-200">{flag.comment.body}</p>
              {/* A reported image has to be visible here, or the report cannot be judged. */}
              {flag.comment.image_url && (
                <a href={flag.comment.image_url} target="_blank" rel="noopener noreferrer" className="mt-2 block w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin-only moderation view of a Supabase storage object */}
                  <img
                    src={flag.comment.image_url}
                    alt="Reported attachment"
                    className="max-h-64 rounded-lg border border-black/8 dark:border-white/14.5"
                  />
                </a>
              )}
              <p className="mt-2 text-sm text-zinc-400">
                Comment by {flag.comment.author?.display_name ?? 'Anonymous'} · Reason: {flag.reason}
              </p>
              <div className="mt-3 flex gap-2">
                <form action={resolveFlag}>
                  <input type="hidden" name="flag_id" value={flag.id} />
                  <button type="submit" className={secondaryButtonClass}>
                    Dismiss report
                  </button>
                </form>
                <form action={deleteFlaggedComment}>
                  <input type="hidden" name="comment_id" value={flag.comment.id} />
                  <input type="hidden" name="flag_id" value={flag.id} />
                  <button type="submit" className={dangerButtonClass}>
                    Delete comment
                  </button>
                </form>
              </div>
            </div>
          ) : null
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Resource suggestions</h1>
        {(suggestions ?? []).length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No suggestions yet.</p>
        )}
        {(suggestions ?? []).map((s) => (
          <div key={s.id} className={cardClass}>
            <p className="text-sm text-zinc-400">
              On <span className="font-medium">{titleById.get(s.target_id) ?? 'unknown'}</span> · suggested by{' '}
              {s.author?.display_name ?? 'a user'}
            </p>
            <a
              href={s.body}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-2 block text-sm break-all text-blue-600 underline underline-offset-2 dark:text-blue-400"
            >
              {s.body}
            </a>
            <div className="mt-3">
              <form action={promoteToMaterial}>
                <input type="hidden" name="comment_id" value={s.id} />
                <input type="hidden" name="body" value={s.body} />
                <button type="submit" className={secondaryButtonClass}>
                  Promote to material
                </button>
              </form>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
