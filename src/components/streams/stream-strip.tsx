import Image from 'next/image'
import { PlayCircle, Radio } from 'lucide-react'

import { Countdown } from '@/components/countdown'

import { formatEventWhen } from '@/lib/events'
import { youtubeThumbnail, type StreamSummary } from '@/lib/streams'
import { primaryButtonClass } from '@/lib/ui'

/**
 * The next stream, above the hero.
 *
 * Server-rendered so it is part of the prerendered shell — the same reasoning as the
 * featured event bar: a strip that arrives after first paint shoves the hero down every time
 * somebody lands here. Only the ticking digits are a client component.
 *
 * It reads the status and never the clock. Under Cache Components a Server Component that
 * calls Date.now() before touching request data is an error, because there is no "now" at
 * prerender time — and the featured event query hit the same wall. Whether a stream is live
 * is the admin's to say; what happens when the countdown reaches zero is the client's.
 */
export function StreamStrip({ stream }: { stream: StreamSummary }) {
  if (stream.status === 'ended' || stream.status === 'cancelled') return null

  const live = stream.status === 'live'
  const thumbnail = youtubeThumbnail(stream.url)

  return (
    <section
      className={`border-b ${
        live
          ? 'border-red-200 bg-red-50 dark:border-red-950 dark:bg-red-950/30'
          : 'border-black/8 bg-zinc-50 dark:border-white/14.5 dark:bg-zinc-950/60'
      }`}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
        {thumbnail && (
          <Image
            src={thumbnail}
            alt=""
            width={160}
            height={90}
            unoptimized
            className="hidden h-[54px] w-24 shrink-0 rounded-md object-cover sm:block"
          />
        )}

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            {live ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                {/* A dot that pulses, so "live" reads as now rather than as a label. */}
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                Live now
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                Next live stream
              </span>
            )}
            <span className="truncate font-medium text-zinc-950 dark:text-zinc-50">
              {stream.title}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            {formatEventWhen(stream.starts_at, null)}
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Only while it is still ahead — a countdown to something already running is
              noise, and the live badge is what says so instead. */}
          {!live && <Countdown startsAt={stream.starts_at} />}
          <a
            href={stream.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${primaryButtonClass} inline-flex shrink-0 items-center gap-2 ${
              live ? 'bg-red-600 hover:bg-red-700' : ''
            }`}
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            {live ? 'Watch now' : 'Set a reminder'}
          </a>
        </div>
      </div>
    </section>
  )
}
