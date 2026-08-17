'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'

import {
  claimAlias,
  setAnonymous,
  setAvatar,
  suggestFreeAliases,
  type AliasOption,
} from '@/app/actions/identity'
import { Avatar } from '@/components/quiz/avatar'
import { AVATARS, avatarLabel } from '@/lib/avatars'
import { primaryButton, secondaryButtonClass } from '@/lib/ui'

/**
 * Who you are in public.
 *
 * The two controls are one panel on purpose. Turning anonymity on without having chosen a
 * nickname first is the state that produces "Player 3f9a1c" on a leaderboard, so the nickname
 * is right there, already suggested, at the moment the question comes up.
 */
export function IdentityForm({
  alias,
  handle,
  isAnonymous,
  realName,
  avatarUrl,
}: {
  alias: string | null
  handle: string | null
  isAnonymous: boolean
  realName: string | null
  avatarUrl: string | null
}) {
  const [options, setOptions] = useState<AliasOption[]>([])
  const [currentAlias, setCurrentAlias] = useState(alias)
  const [currentHandle, setCurrentHandle] = useState(handle)
  const [hidden, setHidden] = useState(isAnonymous)
  const [custom, setCustom] = useState('')
  const [avatar, setChosenAvatar] = useState(avatarUrl)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function suggest() {
    setError(null)
    startTransition(async () => {
      const next = await suggestFreeAliases(6)
      setOptions(next)
      if (next.length === 0) setError('Could not think of any just now. Try again in a moment.')
    })
  }

  function claim(value: string) {
    setError(null)
    startTransition(async () => {
      const result = await claimAlias(value)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setCurrentAlias(value.trim().replace(/\s+/g, ' '))
      setCurrentHandle(result.handle)
      setCustom('')
      // The claimed one is gone from the list either way; leaving it there invites a second
      // click that can only fail.
      setOptions([])
    })
  }

  function toggle(next: boolean) {
    setHidden(next)
    startTransition(async () => {
      const result = await setAnonymous(next)
      if (!result.ok) {
        setHidden(!next)
        setError(result.error ?? 'Could not change that.')
      }
    })
  }

  function chooseAvatar(url: string) {
    const previous = avatar
    // Set first, then confirm. Picking a face is the one interaction here where a spinner
    // between click and change would be more noticeable than the change itself.
    setChosenAvatar(url)
    setError(null)
    startTransition(async () => {
      const result = await setAvatar(url)
      if (!result.ok) {
        setChosenAvatar(previous)
        setError(result.error ?? 'Could not save that.')
      }
    })
  }

  const publicName = hidden ? (currentAlias ?? 'a nickname') : (realName ?? currentAlias ?? 'your name')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">Public identity</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Leaderboards and your profile show{' '}
          <span className="font-medium text-zinc-950 dark:text-zinc-50">{publicName}</span>
          {currentHandle && (
            <>
              {' '}at{' '}
              <Link
                href={`/players/${currentHandle}`}
                className="text-accent underline-offset-2 hover:underline"
              >
                /players/{currentHandle}
              </Link>
            </>
          )}
          .
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-zinc-950 dark:text-zinc-50">Your avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((url) => {
            const picked = avatar === url
            return (
              <button
                key={url}
                type="button"
                onClick={() => chooseAvatar(url)}
                disabled={pending}
                aria-pressed={picked}
                // aria-pressed rather than colour alone, so the choice is announced rather
                // than merely visible.
                className={`rounded-full transition-transform disabled:opacity-60 ${
                  picked
                    ? 'ring-2 ring-accent ring-offset-2 ring-offset-white dark:ring-offset-zinc-900'
                    : 'hover:scale-105'
                }`}
              >
                <Avatar url={url} name={null} size={48} />
                <span className="sr-only">{avatarLabel(url)}</span>
              </button>
            )
          })}
        </div>
        {hidden && (
          <p className="text-xs text-zinc-400">
            Hidden while you are playing anonymously — only you can see it.
          </p>
        )}
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-black/8 p-3 dark:border-white/14.5">
        <input
          type="checkbox"
          checked={hidden}
          onChange={(event) => toggle(event.target.checked)}
          disabled={pending}
          className="mt-0.5 accent-accent"
        />
        <span className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            {hidden ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
            Play anonymously
          </span>
          {/* Precise about what it does and does not cover, because a privacy control people
              over-trust is worse than none. */}
          <span className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Your nickname replaces your name everywhere other people can see you, and your
            avatar is hidden. Your rating, badges and rank still show — that is the point of a
            board. Admins can still see who you are.
          </span>
        </span>
      </label>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={suggest} disabled={pending} className={secondaryButtonClass}>
            <RefreshCw className={`mr-1.5 inline size-4 ${pending ? 'animate-spin' : ''}`} aria-hidden="true" />
            {options.length > 0 ? 'Different ones' : 'Suggest nicknames'}
          </button>
          {currentAlias && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              Currently <span className="font-medium text-zinc-950 dark:text-zinc-50">{currentAlias}</span>
            </span>
          )}
        </div>

        {options.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <li key={option.handle}>
                <button
                  type="button"
                  onClick={() => claim(option.alias)}
                  disabled={pending}
                  className="flex w-full flex-col items-start gap-0.5 rounded-lg border border-black/8 px-3 py-2 text-left transition-colors hover:border-accent/60 hover:bg-accent/5 disabled:opacity-50 dark:border-white/14.5"
                >
                  <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    {option.alias}
                  </span>
                  <span className="text-xs text-zinc-400">/players/{option.handle}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="Or type your own"
            maxLength={28}
            className="min-w-0 flex-1 rounded-md border border-black/8 px-3 py-2 text-sm dark:border-white/14.5 dark:bg-zinc-950"
          />
          <button
            type="button"
            onClick={() => claim(custom)}
            disabled={pending || custom.trim().length < 3}
            className={`${primaryButton('sm')} disabled:opacity-50`}
          >
            Use it
          </button>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  )
}
