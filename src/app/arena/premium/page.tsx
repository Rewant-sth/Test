import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Check, Crown } from 'lucide-react'

import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { contact } from '@/lib/seo'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = {
  title: 'Premium — Quiz Arena',
  description: 'What Premium unlocks in the Arena, and how to get it.',
}

const INCLUDED = [
  'Every question bank, including ones added later',
  'Unlimited rounds — no daily cap',
  'Full performance analysis and history',
  'Priority answers on your questions',
]

export default function PremiumPage() {
  return (
    <div className="flex flex-col gap-5 pb-4">
      <Suspense fallback={<div className={`${cardClass} h-64 animate-pulse`} />}>
        <Body />
      </Suspense>
    </div>
  )
}

async function Body() {
  const profile = await getCurrentProfile()

  let active = false
  let expiresAt: string | null = null
  if (profile) {
    const supabase = await createClient()
    const { data } = await supabase
      .from('subscriptions')
      .select('status, expires_at')
      .eq('user_id', profile.id)
      .maybeSingle()
    active = data?.status === 'active' && (!data.expires_at || new Date(data.expires_at) > new Date())
    expiresAt = data?.expires_at ?? null
  }

  if (active) {
    return (
      <div className={`${cardClass} flex items-center gap-4`}>
        <Mascot pose="trophy" size="lg" bob />
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            <Crown className="size-5 text-amber-500" aria-hidden="true" />
            Premium is active
          </span>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {expiresAt
              ? `Runs until ${new Date(expiresAt).toLocaleDateString('en-GB')}.`
              : 'No expiry set — it stays active.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <section className="flex flex-col items-center gap-3 text-center">
        <Mascot pose="hero" size="xl" bob />
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Go Premium</h1>
        <p className="max-w-md text-zinc-500 dark:text-zinc-400">
          Everything in the Arena, without limits. One payment, one year.
        </p>
      </section>

      <section className={`${cardClass} flex flex-col gap-4`}>
        <ul className="flex flex-col gap-2">
          {INCLUDED.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-200">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>

        {/* Said plainly rather than dressed up as a checkout.
            Paid access in this product is granted by an admin after payment — the same way
            roadmap access and event fees already work — because there is no payment gateway
            wired up. A button here that opened a checkout would be promising something nobody
            can deliver yet, and the honest version converts better than a broken one. */}
        <div className="flex flex-col gap-2 rounded-lg bg-black/[.03] p-4 text-sm dark:bg-white/[.04]">
          <p className="font-medium text-zinc-950 dark:text-zinc-50">How to get it</p>
          <p className="text-zinc-600 dark:text-zinc-300">
            Message us and we will confirm the amount and the payment options available, then
            switch your account over. Access usually goes live the same day.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={`mailto:${contact.email}?subject=Arena%20Premium`} className={primaryButtonClass}>
            Request Premium
          </a>
          <Link href="/arena" className={secondaryButtonClass}>
            Back to the Arena
          </Link>
        </div>

        {!profile && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Sign in first so we can attach Premium to your account.
          </p>
        )}
      </section>
    </>
  )
}
