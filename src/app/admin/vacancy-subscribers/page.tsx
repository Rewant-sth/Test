import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { cardClass } from '@/lib/ui'

/**
 * Who is on the vacancy alert list.
 *
 * Read-only on purpose. Unsubscribing is the subscriber's own act, through the tokenised link
 * in every alert — an admin removing somebody by hand would leave no record on their side and
 * no way for them to undo it. The list is here to answer "is anyone actually signed up" and to
 * spot a stalled confirmation, not to be edited.
 */
export default async function VacancySubscribersPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: subscribers } = await supabase
    .from('vacancy_subscribers')
    .select('id, email, confirmed_at, notified_through, created_at')
    .order('created_at', { ascending: false })
    .limit(200)

  const confirmed = (subscribers ?? []).filter((s) => s.confirmed_at)
  const pending = (subscribers ?? []).filter((s) => !s.confirmed_at)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Vacancy subscribers</h1>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Confirmed</p>
          <p className="mt-1 text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            {confirmed.length}
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Awaiting confirmation</p>
          <p className="mt-1 text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            {pending.length}
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">never clicked the link</p>
        </div>
      </div>

      {(subscribers ?? []).length === 0 ? (
        <div className={`${cardClass} text-center`}>
          <p className="text-zinc-500 dark:text-zinc-400">Nobody has signed up yet.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {(subscribers ?? []).map((subscriber) => (
            <li key={subscriber.id} className={`${cardClass} flex items-center gap-3 p-3`}>
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-950 dark:text-zinc-50">
                {subscriber.email}
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                  subscriber.confirmed_at
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {subscriber.confirmed_at ? 'confirmed' : 'pending'}
              </span>
              <time
                dateTime={subscriber.created_at}
                className="hidden shrink-0 text-xs text-zinc-400 tabular-nums sm:inline"
              >
                {new Date(subscriber.created_at).toLocaleDateString('en-GB')}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
