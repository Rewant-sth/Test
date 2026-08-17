'use client'

import { useFormStatus } from 'react-dom'

import { primaryButtonClass } from '@/lib/ui'

export function SubmitButton({
  children,
  pendingText,
  className,
  disabled = false,
}: {
  children: React.ReactNode
  pendingText?: string
  className?: string
  disabled?: boolean
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={className ?? primaryButtonClass}
    >
      {pending ? (pendingText ?? 'Saving…') : children}
    </button>
  )
}
