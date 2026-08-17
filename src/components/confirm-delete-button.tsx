'use client'

import { dangerButtonClass } from '@/lib/ui'

export function ConfirmDeleteButton({
  confirmMessage,
  children = 'Delete',
  formAction,
  name,
  value,
}: {
  confirmMessage: string
  children?: React.ReactNode
  /** Lets the button live inside a shared form and still target its own action. */
  formAction?: (formData: FormData) => void | Promise<void>
  name?: string
  value?: string
}) {
  return (
    <button
      type="submit"
      formAction={formAction}
      name={name}
      value={value}
      className={dangerButtonClass}
      onClick={(e) => {
        if (!window.confirm(confirmMessage)) {
          e.preventDefault()
        }
      }}
    >
      {children}
    </button>
  )
}
