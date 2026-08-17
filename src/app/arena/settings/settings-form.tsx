'use client'

import { useActionState } from 'react'

import { SubmitButton } from '@/components/submit-button'
import { saveArenaSettings, type SettingsState } from '@/app/actions/arena'
import { inputClass, labelClass } from '@/lib/ui'

export type Preferences = {
  daily_goal: number
  notify_streak: boolean
  notify_cards_due: boolean
  notify_leaderboard: boolean
  notify_vacancies: boolean
}

const TOGGLES = [
  { name: 'notify_streak', label: 'Streak about to lapse', key: 'notify_streak' },
  { name: 'notify_cards_due', label: 'Flashcards due for review', key: 'notify_cards_due' },
  { name: 'notify_leaderboard', label: 'Somebody passes you on a board', key: 'notify_leaderboard' },
  { name: 'notify_vacancies', label: 'A new vacancy notice is published', key: 'notify_vacancies' },
] as const

export function SettingsForm({ preferences }: { preferences: Preferences }) {
  const [state, formAction] = useActionState<SettingsState, FormData>(saveArenaSettings, {})

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <label htmlFor="daily_goal" className={labelClass}>Daily goal</label>
        <input
          id="daily_goal"
          name="daily_goal"
          type="number"
          min={1}
          max={100}
          defaultValue={preferences.daily_goal}
          className={`${inputClass} max-w-28`}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Questions a day. Ten is about five minutes; the number that gets met beats the number
          that sounds impressive.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={labelClass}>Tell me about</legend>
        {TOGGLES.map((toggle) => (
          <label key={toggle.name} className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              name={toggle.name}
              defaultChecked={preferences[toggle.key]}
              className="size-4 accent-accent"
            />
            {toggle.label}
          </label>
        ))}
      </fieldset>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
      {state.saved && (
        <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">Saved.</p>
      )}

      <SubmitButton>Save settings</SubmitButton>
    </form>
  )
}
