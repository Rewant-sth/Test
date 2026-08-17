import Link from 'next/link'
import { MailPlus, Search } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage, type UserRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, inputClass } from '@/lib/ui'

import { revokeInvitation } from './actions'
import { GrantRoleForm } from './grant-role-form'
import { MemberRoleForm } from './member-role-form'
import { ROLE_LABEL, ROLE_OPTIONS, ROLE_PILL } from './roles'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export default async function AdminTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const admin = await requireAdminPage()

  const { q } = await searchParams
  const supabase = await createClient()

  // admin_list_members() is a definer function that checks is_admin() itself — profiles
  // holds no email column, and it must not, because its SELECT policy is public.
  const [{ data: members, error }, { data: invitations }] = await Promise.all([
    supabase.rpc('admin_list_members', { p_query: q?.trim() || undefined }),
    supabase
      .from('role_invitations')
      .select('email, role, created_at')
      .order('created_at', { ascending: false }),
  ])

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Team & roles</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Who can get into this panel, and how much of it they see.
        </p>
      </div>

      <section className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
            <MailPlus className="h-4 w-4" aria-hidden="true" />
            Give somebody access
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Sign-in is Google only, so accounts cannot be created here. Grant the role to an
            address and it applies the next time that person signs in — immediately, if they
            already have an account.
          </p>
        </div>

        <GrantRoleForm />

        <dl className="flex flex-col gap-1 border-t border-black/8 pt-3 text-sm dark:border-white/14.5">
          {ROLE_OPTIONS.map((option) => (
            <div key={option.value} className="flex flex-wrap gap-x-2">
              <dt className="font-medium text-zinc-700 dark:text-zinc-300">{option.label}</dt>
              <dd className="text-zinc-500 dark:text-zinc-400">{option.description}</dd>
            </div>
          ))}
        </dl>
      </section>

      {(invitations ?? []).length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">
            Waiting for first sign-in
          </h2>
          <ul className="flex flex-col gap-2">
            {(invitations ?? []).map((invitation) => (
              <li
                key={invitation.email}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/8 px-4 py-3 dark:border-white/14.5"
              >
                <div className="min-w-0">
                  <span className="block break-all font-medium text-zinc-950 dark:text-zinc-50">
                    {invitation.email}
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    Invited {dateFormatter.format(new Date(invitation.created_at))}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <RolePill role={invitation.role} />
                  <form action={revokeInvitation}>
                    <input type="hidden" name="email" value={invitation.email} />
                    <ConfirmDeleteButton
                      confirmMessage={`Withdraw the invitation for ${invitation.email}?`}
                    >
                      Withdraw
                    </ConfirmDeleteButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">Members</h2>

          <form className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={q ?? ''}
              placeholder="Name or email"
              aria-label="Search members"
              className={`${inputClass} pl-9`}
            />
          </form>
        </div>

        {q && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Matching “{q}” ·{' '}
            <Link href="/admin/team" className="underline hover:no-underline">
              clear
            </Link>
          </p>
        )}

        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error.message}
          </p>
        ) : (members ?? []).length === 0 ? (
          <p className="rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-zinc-500 dark:border-white/14.5 dark:text-zinc-400">
            Nobody matches that search.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(members ?? []).map((member) => (
              <li
                key={member.id}
                className="flex flex-col gap-3 rounded-xl border border-black/8 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/14.5"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-zinc-950 dark:text-zinc-50">
                      {member.display_name ?? 'Unnamed account'}
                    </span>
                    <RolePill role={member.role} />
                    {member.id === admin.id && <span className="text-sm text-zinc-400">you</span>}
                  </div>
                  <span className="text-sm break-all text-zinc-500 dark:text-zinc-400">
                    {member.email}
                  </span>
                  <span className="text-sm text-zinc-400">
                    Joined {dateFormatter.format(new Date(member.created_at))}
                  </span>
                </div>

                <MemberRoleForm
                  userId={member.id}
                  role={member.role}
                  name={member.display_name ?? member.email}
                  isSelf={member.id === admin.id}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function RolePill({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_PILL[role]}`}
    >
      {ROLE_LABEL[role]}
    </span>
  )
}
