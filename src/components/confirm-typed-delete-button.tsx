'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { normalizeConfirmation } from '@/lib/confirm'
import { dangerButtonClass, inputClass, labelClass, secondaryButtonClass } from '@/lib/ui'

/**
 * A delete control that makes you type the thing's name before it will submit.
 *
 * window.confirm() is one keystroke away from destroying an event and everything filed
 * under it, and it looks identical to every other confirm on the page — which is exactly
 * how a row gets deleted by muscle memory. Typing the name cannot be done by reflex: it
 * forces you to look at *which* record you are on before anything happens.
 *
 * The button that finally submits is a real submit button inside the surrounding form, so
 * the server action still receives the form's fields. The typed value rides along in a
 * hidden input, because the server re-checks it — a guard that only exists in the browser
 * is a guard against slips, not against a form posted directly.
 */
export function ConfirmTypedDeleteButton({
  expected,
  heading,
  consequence,
  inputName = 'confirm_title',
  children = 'Delete',
}: {
  /** The exact text the admin has to type — the event's own title. */
  expected: string
  heading: string
  /** What is lost along with it, spelled out in the dialog. */
  consequence: string
  inputName?: string
  children?: React.ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [value, setValue] = useState('')
  const inputId = useId()
  const matches = normalizeConfirmation(value) === normalizeConfirmation(expected)

  // Clear the box whenever the dialog closes, so reopening never starts out already armed
  // — including after an Escape, which is why this hangs off the dialog's own close event
  // rather than the cancel button.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const reset = () => setValue('')
    dialog.addEventListener('close', reset)
    return () => dialog.removeEventListener('close', reset)
  }, [])

  return (
    <>
      <button
        type="button"
        className={dangerButtonClass}
        onClick={() => dialogRef.current?.showModal()}
      >
        {children}
      </button>

      {/* showModal() puts this in the top layer, traps focus and handles Escape; a div
          would have to reimplement all three. */}
      <dialog
        ref={dialogRef}
        aria-labelledby={`${inputId}-title`}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-black/8 bg-white p-0 text-left backdrop:bg-black/50 dark:border-white/14.5 dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1.5">
            <h2
              id={`${inputId}-title`}
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              {heading}
            </h2>
            <p className="text-base text-zinc-600 dark:text-zinc-400">{consequence}</p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor={inputId} className={labelClass}>
              Type the name to confirm
            </label>
            {/* The name is shown as selectable text rather than placeholder text: a
                placeholder disappears the moment you start typing, which is precisely when
                you need to still be able to read it. */}
            <p className="rounded-lg bg-zinc-100 px-3 py-2 font-medium break-words text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100">
              {expected}
            </p>
            <input
              id={inputId}
              name={inputName}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              // Off across the board: a browser offering to autofill the one string that
              // unlocks the delete would hand back the reflex this exists to break.
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!matches}
              className={`${dangerButtonClass} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              Delete permanently
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
