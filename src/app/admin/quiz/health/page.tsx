import { Suspense } from 'react'
import Link from 'next/link'
import { AlertTriangle, EyeOff, FolderOpen } from 'lucide-react'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass, secondaryButtonClass } from '@/lib/ui'

export default function BankHealthPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Bank health</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            What needs attention, per exam — counted rather than eyeballed.
          </p>
        </div>
        <Link href="/admin/quiz" className={secondaryButtonClass}>All questions</Link>
      </div>

      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <Health />
      </Suspense>
    </div>
  )
}

/**
 * The three numbers worth acting on, and why they are these three.
 *
 * At fifty questions an admin reads the list and knows the bank. At a hundred thousand nobody
 * does, so quality stops being something you notice and becomes something you have to compute.
 * Each figure here is a specific piece of work with a link that goes straight to it — a
 * dashboard that reports a problem without saying which rows have it is a dashboard that gets
 * read once.
 */
async function Health() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data } = await supabase.rpc('admin_bank_health')
  const banks = data ?? []

  if (banks.length === 0) {
    return (
      <div className={`${cardClass} text-center`}>
        <p className="text-zinc-500 dark:text-zinc-400">No exam categories yet.</p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {banks.map((bank) => {
        const live = bank.published
        const problems = [
          {
            key: 'unfiled',
            count: bank.unsubjected,
            label: 'unfiled',
            detail: 'No subject, so they cannot be browsed or targeted by topic.',
            icon: FolderOpen,
            href: `/admin/quiz?domain=${bank.exam_category_id}`,
          },
          {
            key: 'unseen',
            count: bank.unseen,
            label: 'never answered',
            detail: 'Published, but the rating is still the number it was seeded with.',
            icon: EyeOff,
            href: `/admin/quiz?domain=${bank.exam_category_id}&status=published`,
          },
          {
            key: 'suspect',
            count: bank.suspect,
            label: 'suspect',
            detail:
              'Answered 20+ times and almost always right or almost always wrong. The second usually means a wrong answer key rather than a hard question.',
            icon: AlertTriangle,
            href: `/admin/quiz?domain=${bank.exam_category_id}&status=published`,
          },
        ].filter((problem) => problem.count > 0)

        return (
          <li key={bank.exam_category_id} className={`${cardClass} flex flex-col gap-4`}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{bank.category_name}</h2>
              <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
                {live.toLocaleString('en-GB')} live · {bank.draft.toLocaleString('en-GB')} draft ·{' '}
                {bank.retired.toLocaleString('en-GB')} retired
                {bank.median_rating != null && ` · median rating ${Math.round(bank.median_rating)}`}
              </span>
            </div>

            {/* The mix, drawn. Which way a bank leans is the thing a row of numbers hides:
                mostly-draft means a review backlog, mostly-retired means it is being replaced. */}
            {bank.total > 0 && (
              <div
                className="flex h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10"
                role="img"
                aria-label={`${live} published, ${bank.draft} draft, ${bank.retired} retired`}
              >
                <span className="bg-emerald-500" style={{ width: `${(live / bank.total) * 100}%` }} />
                <span className="bg-amber-500" style={{ width: `${(bank.draft / bank.total) * 100}%` }} />
                <span className="bg-zinc-400" style={{ width: `${(bank.retired / bank.total) * 100}%` }} />
              </div>
            )}

            {problems.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {bank.total === 0 ? 'Nothing in this bank yet.' : 'Nothing needs attention.'}
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-3">
                {problems.map(({ key, count, label, detail, icon: Icon, href }) => (
                  <li key={key}>
                    <Link
                      href={href}
                      className="flex h-full flex-col gap-1 rounded-lg border border-black/8 p-3 transition-colors hover:border-accent/50 hover:bg-accent/5 dark:border-white/14.5"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        <Icon className="size-4 text-amber-500" aria-hidden="true" />
                        <span className="tabular-nums">{count.toLocaleString('en-GB')}</span>
                        {label}
                      </span>
                      <span className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {detail}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
