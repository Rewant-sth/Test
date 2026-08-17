import Link from 'next/link'
import { notFound } from 'next/navigation'
import { KeyRound } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { formatEventPrice } from '@/lib/events'
import { createClient } from '@/lib/supabase/server'
import { cardClass } from '@/lib/ui'

import { GrantAccessForm } from '../../grant-access-form'
import { revokeRoadmapAccess } from '../../actions'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/**
 * Who holds the paid section of one roadmap.
 *
 * Reads through admin_roadmap_access_list(), a definer function that checks is_admin()
 * itself — the same reason the team page uses one: profiles carries no email, and the
 * addresses live in auth.users where RLS keeps them.
 */
export default async function RoadmapAccessPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()

  const { data: roadmap } = await supabase
    .from('roadmaps')
    .select('id, title, slug, price, paid_from_position')
    .eq('id', id)
    .maybeSingle()

  if (!roadmap) {
    notFound()
  }

  const { data: members, error } = await supabase.rpc('admin_roadmap_access_list', {
    p_roadmap_id: id,
  })

  const isPaid = roadmap.paid_from_position !== null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
            Access · {roadmap.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {isPaid
              ? `Stages from ${roadmap.paid_from_position! + 1} onward need access${
                  roadmap.price ? ` · ${formatEventPrice(roadmap.price)}` : ''
                }`
              : 'This roadmap is entirely free — nothing here has any effect until you set a paid stage.'}
          </p>
        </div>
        <Link
          href={`/admin/roadmaps/${id}/edit`}
          className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
        >
          ← Roadmap settings
        </Link>
      </div>

      <section className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Grant access
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            There is no payment gateway here — collect the money however you already do, then
            grant it. The person must have signed in with Google at least once.
          </p>
        </div>
        <GrantAccessForm roadmapId={id} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">
          Who has access {members && members.length > 0 && <span className="text-zinc-400">{members.length}</span>}
        </h2>

        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error.message}
          </p>
        ) : (members ?? []).length === 0 ? (
          <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
            Nobody yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(members ?? []).map((member) => (
              <li
                key={member.user_id}
                className="flex flex-col gap-2 rounded-xl border border-black/8 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/14.5"
              >
                <div className="min-w-0">
                  <span className="font-medium text-zinc-950 dark:text-zinc-50">
                    {member.display_name ?? 'Unnamed account'}
                  </span>
                  <span className="block text-sm break-all text-zinc-500 dark:text-zinc-400">
                    {member.email}
                  </span>
                  <span className="text-sm text-zinc-400">
                    Granted {dateFormatter.format(new Date(member.granted_at))}
                    {member.note ? ` · ${member.note}` : ''}
                  </span>
                </div>

                <form action={revokeRoadmapAccess} className="shrink-0">
                  <input type="hidden" name="roadmap_id" value={id} />
                  <input type="hidden" name="user_id" value={member.user_id} />
                  <ConfirmDeleteButton
                    confirmMessage={`Remove access for ${member.email}?`}
                  >
                    Revoke
                  </ConfirmDeleteButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
