import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { confirmVacancyAlerts } from '@/app/actions/vacancy-alerts'
import { VacancyTokenForm } from '@/components/vacancy-token-form'
import { secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Confirm vacancy alerts',
  // Nothing here should ever appear in a search result: the page is only reachable with a
  // token, and an indexed copy would be a token in a public index.
  robots: { index: false, follow: false },
}

// The shell prerenders; only the part that reads the token is per-request. Awaiting
// searchParams in the page body instead would hold the whole route back from rendering,
// which Cache Components rejects at build time.
export default function ConfirmVacancyAlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <Suspense fallback={<ConfirmSkeleton />}>
        <ConfirmBody searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function ConfirmBody({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams

  if (!token) {
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            That link is incomplete
          </h1>
          <p className="text-lg text-zinc-500 dark:text-zinc-400">
            Confirmation links carry a token. Open the one in your email, or sign up again.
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
        <h1 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">One last step</h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400">
          Confirm below and we will email you whenever the Public Service Commission publishes a
          new vacancy notice.
        </p>
      </div>
      <VacancyTokenForm
        action={confirmVacancyAlerts}
        token={token}
        submitLabel="Confirm subscription"
        pendingLabel="Confirming…"
        doneTitle="You are subscribed"
        doneBody="The next notice the commission publishes will land in your inbox. Every alert has an unsubscribe link."
      />
    </>
  )
}

function ConfirmSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-9 w-56 animate-pulse rounded bg-black/8 dark:bg-white/10" />
      <div className="h-6 w-full animate-pulse rounded bg-black/8 dark:bg-white/10" />
      <div className="h-12 w-52 animate-pulse rounded-full bg-black/8 dark:bg-white/10" />
    </div>
  )
}
