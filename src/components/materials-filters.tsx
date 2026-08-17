'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X } from 'lucide-react'

import { inputClass, secondaryButtonClass, selectClass as baseSelectClass } from '@/lib/ui'

export type SortKey = 'newest' | 'likes' | 'comments' | 'title'

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'likes', label: 'Most liked' },
  { value: 'comments', label: 'Most discussed' },
  { value: 'title', label: 'Title (A–Z)' },
]

const TYPE_OPTIONS = [
  { value: 'pdf', label: 'PDF' },
  { value: 'notes', label: 'Notes' },
  { value: 'link', label: 'Link' },
  { value: 'video_link', label: 'Video' },
]

export type MaterialsFilterValues = {
  q: string
  category: string
  subject: string
  type: string
  sort: SortKey
}

export function MaterialsFilters({
  categories,
  subjects,
  current,
  resultCount,
}: {
  categories: { id: string; name: string }[]
  subjects: { id: string; name: string; exam_category_id: string }[]
  current: MaterialsFilterValues
  resultCount: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [values, setValues] = useState(current)

  // Narrowed as soon as the category changes, rather than waiting for the next page load.
  const visibleSubjects = useMemo(
    () => subjects.filter((s) => !values.category || s.exam_category_id === values.category),
    [subjects, values.category]
  )

  const hasFilters = Boolean(values.q || values.category || values.subject || values.type) || values.sort !== 'newest'

  function apply(next: MaterialsFilterValues) {
    setValues(next)
    const params = new URLSearchParams()
    if (next.q.trim()) params.set('q', next.q.trim())
    if (next.category) params.set('category', next.category)
    if (next.subject) params.set('subject', next.subject)
    if (next.type) params.set('type', next.type)
    if (next.sort !== 'newest') params.set('sort', next.sort)
    const qs = params.toString()
    startTransition(() => router.push(qs ? `/materials?${qs}` : '/materials'))
  }

  function update(patch: Partial<MaterialsFilterValues>) {
    const next = { ...values, ...patch }
    // A subject from the old category would silently return zero results.
    if (patch.category !== undefined && next.subject) {
      const stillValid = subjects.some(
        (s) => s.id === next.subject && (!next.category || s.exam_category_id === next.category)
      )
      if (!stillValid) next.subject = ''
    }
    apply(next)
  }

  const selectClass = `${baseSelectClass} sm:w-auto`

  return (
    <div className="flex flex-col gap-3">
      {/* Falls back to a plain GET submit when JS has not loaded. */}
      <form
        method="get"
        onSubmit={(e) => {
          e.preventDefault()
          apply(values)
        }}
        className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <div className="relative flex-1 sm:min-w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            name="q"
            value={values.q}
            onChange={(e) => setValues((v) => ({ ...v, q: e.target.value }))}
            placeholder="Search materials…"
            aria-label="Search materials"
            className={`${inputClass} pl-9`}
          />
        </div>

        <select
          name="category"
          value={values.category}
          onChange={(e) => update({ category: e.target.value })}
          aria-label="Exam category"
          className={selectClass}
        >
          <option value="">All exam categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          name="subject"
          value={values.subject}
          onChange={(e) => update({ subject: e.target.value })}
          aria-label="Subject"
          className={selectClass}
        >
          <option value="">All subjects</option>
          {visibleSubjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          name="type"
          value={values.type}
          onChange={(e) => update({ type: e.target.value })}
          aria-label="Material type"
          className={selectClass}
        >
          <option value="">All types</option>
          {TYPE_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          name="sort"
          value={values.sort}
          onChange={(e) => update({ sort: e.target.value as SortKey })}
          aria-label="Sort by"
          className={selectClass}
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {/* Selects apply on change, so this only matters for the search box and no-JS use. */}
        <button type="submit" className={`${secondaryButtonClass} sm:hidden`}>
          Apply
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
        <span aria-live="polite">
          {pending ? 'Updating…' : `${resultCount} ${resultCount === 1 ? 'material' : 'materials'}`}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => apply({ q: '', category: '', subject: '', type: '', sort: 'newest' })}
            className="inline-flex items-center gap-1 text-zinc-500 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
