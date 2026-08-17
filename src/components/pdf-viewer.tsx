import { Download, ExternalLink, FileText } from 'lucide-react'

import { cardClass } from '@/lib/ui'

export function PdfViewer({
  url,
  title,
  variant = 'full',
}: {
  url: string
  title: string
  /** 'preview' renders a paid material's excerpt: badge shown, download suppressed. */
  variant?: 'full' | 'preview'
}) {
  const isPreview = variant === 'preview'
  const downloadUrl = `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(title)}`

  return (
    <div className={`${cardClass} overflow-hidden p-0`}>
      <div className="flex items-center justify-between gap-3 border-b border-black/8 px-4 py-2.5 dark:border-white/14.5">
        <div className="flex min-w-0 items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
          <FileText className="h-4 w-4 shrink-0" />
          <span className="truncate">{title}</span>
          {isPreview && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              Preview
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in new tab"
            title="Open in new tab"
            className="rounded-md p-2 text-zinc-500 hover:bg-black/4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          {!isPreview && (
            <a
              href={downloadUrl}
              aria-label="Download"
              title="Download"
              className="rounded-md p-2 text-zinc-500 hover:bg-black/4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
      <iframe src={url} title={title} className="h-[55vh] w-full border-0 sm:h-[70vh]" />
    </div>
  )
}
