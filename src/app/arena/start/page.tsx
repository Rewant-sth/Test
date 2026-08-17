import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { completeOnboarding, skipOnboarding } from '@/app/actions/onboarding'
import { generateAliases } from '@/lib/identity'
import { Mascot } from '@/components/quiz/mascot'
import { getCurrentProfile } from '@/lib/auth'
import { getQuizDomains } from '@/lib/queries/quiz'
import { createClient } from '@/lib/supabase/server'
import { cardClass, primaryButtonClass } from '@/lib/ui'

export const metadata: Metadata = { title: 'Set up — Quiz Arena', robots: { index: false } }

const GOALS = [
  { value: 5, label: '5 a day', detail: 'A few minutes' },
  { value: 10, label: '10 a day', detail: 'The usual' },
  { value: 20, label: '20 a day', detail: 'Serious' },
  { value: 30, label: '30 a day', detail: 'Exam is close' },
]

const EXPERIENCE = [
  { value: 'new', label: 'Just starting', detail: 'First time preparing' },
  { value: 'studying', label: 'Studying now', detail: 'Some way in' },
  { value: 'retaking', label: 'Sitting again', detail: 'Been through it before' },
]

export default function StartPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-4">
      <Suspense fallback={<div className={`${cardClass} h-96 animate-pulse`} />}>
        <Setup />
      </Suspense>
    </div>
  )
}

/**
 * A few questions before the Arena.
 *
 * Not a wall — every one is optional and the whole thing can be skipped, because a form
 * standing between somebody and the product they came for is a form that loses them. What it
 * buys when they do answer is a first round in the right bank instead of a list of banks to
 * choose from, and a daily goal that means something rather than a default of ten.
 *
 * It is asked once. `onboarded_at` records that it was asked, not that it was answered.
 */
async function Setup() {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login?next=/arena/start')

  const supabase = await createClient()
  const { data: prefs } = await supabase
    .from('quiz_preferences')
    .select('onboarded_at')
    .eq('user_id', profile.id)
    .maybeSingle()

  // Reached directly after already answering: nothing to do here.
  if (prefs?.onboarded_at) redirect('/arena')

  const domains = await getQuizDomains()
  // A handful of ready-made ones beside the field, because "pick a nickname" from a blank box
  // is a harder question than it looks and most people would rather choose than invent.
  const ideas = generateAliases(3)

  return (
    <>
      <div className="flex items-center gap-4">
        <Mascot pose="hero" size="lg" bob />
        <div>
          <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
            A few quick questions
          </h1>
          <p className="mt-1 text-zinc-500 dark:text-zinc-400">
            So the first round lands somewhere useful. All of them are optional.
          </p>
        </div>
      </div>

      <form action={completeOnboarding} className="flex flex-col gap-5">
        <fieldset className={`${cardClass} flex flex-col gap-3`}>
          <legend className="px-1 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            Which exam are you preparing for?
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {domains.map((domain) => (
              <label
                key={domain.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-black/8 px-3 py-2.5 transition-colors has-checked:border-accent/60 has-checked:bg-accent/5 dark:border-white/14.5"
              >
                <input
                  type="radio"
                  name="primary_category_id"
                  value={domain.id}
                  className="accent-accent"
                />
                <span className="flex flex-col">
                  <span className="text-sm text-zinc-950 dark:text-zinc-50">{domain.name}</span>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    {domain.questionCount} question{domain.questionCount === 1 ? '' : 's'}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${cardClass} flex flex-col gap-3`}>
          <legend className="px-1 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            What should we call you on the boards?
          </legend>
          <input
            name="alias"
            list="alias-ideas"
            maxLength={28}
            placeholder="A nickname — optional"
            className="w-full rounded-md border border-black/8 px-3 py-2.5 text-base dark:border-white/14.5 dark:bg-zinc-950"
          />
          {/* A datalist rather than a button that regenerates: no round trip, no client
              JavaScript, and the field still accepts anything typed over the top. */}
          <datalist id="alias-ideas">
            {ideas.map((idea) => (
              <option key={idea} value={idea} />
            ))}
          </datalist>
          <p className="text-xs text-zinc-400">
            Used instead of your real name if you ever turn on anonymous play. Try{' '}
            <span className="font-medium text-zinc-500 dark:text-zinc-400">{ideas[0]}</span>, or
            type your own.
          </p>
        </fieldset>

        <fieldset className={`${cardClass} flex flex-col gap-3`}>
          <legend className="px-1 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            How many questions a day?
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {GOALS.map((goal) => (
              <label
                key={goal.value}
                className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-black/8 px-3 py-2.5 transition-colors has-checked:border-accent/60 has-checked:bg-accent/5 dark:border-white/14.5"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="daily_goal"
                    value={goal.value}
                    defaultChecked={goal.value === 10}
                    className="accent-accent"
                  />
                  <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    {goal.label}
                  </span>
                </span>
                <span className="pl-6 text-xs text-zinc-400">{goal.detail}</span>
              </label>
            ))}
          </div>
          {/* Said plainly, because a goal that punishes you for missing it is a goal people
              quietly stop setting. */}
          <p className="text-xs text-zinc-400">
            Nothing happens if you miss it. It is a target, not a rule.
          </p>
        </fieldset>

        <fieldset className={`${cardClass} flex flex-col gap-3`}>
          <legend className="px-1 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            Where are you up to?
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {EXPERIENCE.map((option) => (
              <label
                key={option.value}
                className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-black/8 px-3 py-2.5 transition-colors has-checked:border-accent/60 has-checked:bg-accent/5 dark:border-white/14.5"
              >
                <span className="flex items-center gap-2">
                  <input type="radio" name="experience" value={option.value} className="accent-accent" />
                  <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    {option.label}
                  </span>
                </span>
                <span className="pl-6 text-xs text-zinc-400">{option.detail}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={primaryButtonClass}>
            Into the Arena
          </button>
          <button
            type="submit"
            formAction={skipOnboarding}
            className="text-sm text-zinc-500 underline-offset-2 hover:underline dark:text-zinc-400"
          >
            Skip for now
          </button>
        </div>
      </form>

      <p className="text-xs text-zinc-400">
        You can change any of this later in{' '}
        <Link href="/arena/settings" className="underline underline-offset-2">
          settings
        </Link>
        .
      </p>
    </>
  )
}
