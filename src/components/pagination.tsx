import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const pageHref = (
  basePath: string,
  page: number,
  searchParams: Record<string, string | undefined>
) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams)) {
    if (value) params.set(key, value)
  }
  params.set('page', String(page))
  return `${basePath}?${params.toString()}`
}

export function Pagination({
  currentPage,
  totalPages,
  basePath,
  searchParams = {},
}: {
  currentPage: number
  totalPages: number
  basePath: string
  searchParams?: Record<string, string | undefined>
}) {
  if (totalPages <= 1) return null

  const navButtonClass =
    'flex items-center gap-1 rounded-full border border-black/8 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/4 dark:border-white/14.5 dark:hover:bg-[#1a1a1a]'
  const disabledClass =
    'flex items-center gap-1 rounded-full border border-black/8 px-3 py-1.5 text-sm font-medium text-zinc-300 dark:border-white/14.5 dark:text-zinc-700'

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
      {currentPage > 1 ? (
        <Link href={pageHref(basePath, currentPage - 1, searchParams)} className={navButtonClass}>
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous</span>
        </Link>
      ) : (
        <span className={disabledClass}>
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous</span>
        </span>
      )}

      <span className="text-sm text-zinc-500 dark:text-zinc-400">
        Page {currentPage} of {totalPages}
      </span>

      {currentPage < totalPages ? (
        <Link href={pageHref(basePath, currentPage + 1, searchParams)} className={navButtonClass}>
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className={disabledClass}>
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  )
}
