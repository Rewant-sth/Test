'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Check, Link2, Share2 } from 'lucide-react'

import { FacebookIcon, WhatsappIcon, XIcon } from '@/components/social-icons'
import { secondaryButtonClass } from '@/lib/ui'

type Target = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  href: (url: string, title: string) => string
}

// Instagram and YouTube are in the footer but have no web share endpoint, so they
// are deliberately absent here — the native sheet covers them on mobile.
const TARGETS: Target[] = [
  {
    label: 'WhatsApp',
    icon: WhatsappIcon,
    href: (url, title) => `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
  },
  {
    label: 'Facebook',
    icon: FacebookIcon,
    href: (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    label: 'X',
    icon: XIcon,
    href: (url, title) =>
      `https://x.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
  },
]

// Desktop Chrome and Safari both implement navigator.share, so its presence says nothing
// about whether the native sheet is the better affordance — on a desktop it opens an OS
// panel offering AirDrop and Notes rather than the social targets above. Gate on a coarse
// pointer so phones and tablets get the one-tap sheet and desktops get the explicit menu.
// The value never changes for the life of the page, so the store never notifies; the
// separate server snapshot keeps hydration matching by always rendering the menu path.
const subscribeToNothing = () => () => {}
const hasNativeShare = () =>
  typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
const noNativeShare = () => false

export function ShareButton({
  title,
  align = 'left',
}: {
  title: string
  /** Which edge the menu is anchored to — pick the one that keeps it inside the container. */
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const canNativeShare = useSyncExternalStore(subscribeToNothing, hasNativeShare, noNativeShare)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    function onPointerDown(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard is blocked outside a secure context or without permission; leave the
      // menu open so the URL can still be copied from the address bar.
    }
  }, [])

  const handleTrigger = useCallback(async () => {
    if (canNativeShare) {
      try {
        await navigator.share({ title, url: window.location.href })
        return
      } catch {
        // The user dismissed the sheet, or the browser refused — fall through to the menu.
      }
    }
    setOpen((v) => !v)
  }, [canNativeShare, title])

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTrigger}
        aria-haspopup={canNativeShare ? undefined : 'menu'}
        aria-expanded={canNativeShare ? undefined : open}
        className={`${secondaryButtonClass} inline-flex items-center gap-2`}
      >
        <Share2 className="h-4 w-4" />
        Share
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Share this material"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} z-20 mt-2 w-48 overflow-hidden rounded-xl border border-black/8 bg-white py-1 shadow-lg dark:border-white/14.5 dark:bg-zinc-900`}
        >
          {TARGETS.map(({ label, icon: Icon, href }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                window.open(href(window.location.href, title), '_blank', 'noopener,noreferrer')
                setOpen(false)
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-base text-zinc-700 transition-colors hover:bg-black/4 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]"
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}

          <button
            type="button"
            role="menuitem"
            onClick={copyLink}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-base text-zinc-700 transition-colors hover:bg-black/4 dark:text-zinc-300 dark:hover:bg-[#1a1a1a]"
          >
            {copied ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Link2 className="h-4 w-4 shrink-0" />
            )}
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      )}

      <span aria-live="polite" className="sr-only">
        {copied ? 'Link copied to clipboard' : ''}
      </span>
    </div>
  )
}
