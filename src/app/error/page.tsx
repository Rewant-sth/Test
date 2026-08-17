import Link from 'next/link'

import { primaryButtonClass } from '@/lib/ui'

export default function ErrorPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 dark:bg-black">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Please try again, or head back to the homepage.
        </p>
        <Link href="/" className={`mt-6 inline-block ${primaryButtonClass}`}>
          Back to home
        </Link>
      </div>
    </div>
  )
}
