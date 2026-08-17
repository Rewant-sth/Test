import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { unsubscribeVacancyAlerts } from '@/app/actions/vacancy-alerts'
import { VacancyTokenForm } from '@/components/vacancy-token-form'
import { secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Unsubscribe from vacancy alerts',
  robots: { index: false, follow: false },
}

// Same shape as the confirm page: static shell, and only the token read is per-request.
export default function UnsubscribeVacancyAlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <Suspense fallback={<UnsubscribeSkeleton />}>
        <UnsubscribeBody searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function UnsubscribeBody({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams

  if (!token) {
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            That link is incomplete
          </h1>
          <p className="text-lg text-zinc-500 dark:text-zinc-400">
            Unsubscribe links carry a token. Open the one at the bottom of any alert we sent you.
          </p>
        </div>
        <Link href="/vacancies" className={secondaryButtonClass}>
          Back to vacancy notices
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
          Stop vacancy alerts?
        </h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400">
          Your address will be removed from the list. You can sign up again at any time.
        </p>
      </div>
      <VacancyTokenForm
        action={unsubscribeVacancyAlerts}
        token={token}
        submitLabel="Unsubscribe"
        pendingLabel="Unsubscribing…"
        doneTitle="You are unsubscribed"
        doneBody="No more vacancy alerts will be sent to this address. The notices themselves stay on the site if you want to check in."
      />
    </>
  )
}

function UnsubscribeSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-9 w-56 animate-pulse rounded bg-black/8 dark:bg-white/10" />
      <div className="h-6 w-full animate-pulse rounded bg-black/8 dark:bg-white/10" />
      <div className="h-12 w-40 animate-pulse rounded-full bg-black/8 dark:bg-white/10" />
    </div>
  )
}
