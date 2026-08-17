import { Suspense } from 'react'
import Link from 'next/link'
import { Pencil, Search } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { Pagination } from '@/components/pagination'
import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  cardClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
} from '@/lib/ui'

import { bulkSetStatus, bulkSetSubject, deleteQuestion, setQuestionStatus } from './actions'

const PER_PAGE = 25

const STATUS_PILL: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  published: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  retired: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
}

/** The one-click change that gets made most: moving a reviewed draft into play. */
const NEXT_STATUS: Record<string, { next: string; label: string }> = {
  draft: { next: 'published', label: 'Publish' },
  published: { next: 'retired', label: 'Retire' },
  retired: { next: 'published', label: 'Restore' },
}

type Params = {
  q?: string
  status?: string
  domain?: string
  subject?: string
  page?: string
}

export default function AdminQuizPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Quiz questions</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Search, file by subject, and act on a whole selection at once.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/quiz/health" className={secondaryButtonClass}>Bank health</Link>
          <Link href="/admin/quiz/import" className={secondaryButtonClass}>Import</Link>
          <Link href="/admin/quiz/new" className={primaryButtonClass}>New question</Link>
        </div>
      </div>

      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <QuestionList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

/**
 * The browser, built for a bank far larger than the one it has.
 *
 * Everything here is shaped by one assumption: past a few hundred questions nobody scrolls to
 * the one they want, so the list is a result set rather than a catalogue. Search comes first,
 * the filters narrow it, and the actions work on a selection rather than a row — because the
 * job that actually takes an afternoon is "publish the three hundred I just imported", not
 * "edit this one".
 *
 * One round trip: `admin_question_page` does the filtering, the search, the ordering, the join
 * to categories and subjects, and the total. Doing it in the application meant a query for the
 * rows, another for the count, and a third for the names.
 */
async function QuestionList({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdminPage()

  const params = await searchParams
  const query = params.q?.trim() ?? ''
  const status = params.status ?? ''
  const domain = params.domain ?? ''
  const subject = params.subject ?? ''
  const page = Math.max(1, Number(params.page ?? '1') || 1)

  const supabase = await createClient()

  const [{ data: domains }, { data: subjects }, { data: rows }] = await Promise.all([
    supabase.from('exam_categories').select('id, name').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
    supabase.rpc('admin_question_page', {
      p_query: query || undefined,
      p_category: domain || undefined,
      p_subject: subject || undefined,
      p_status: status || undefined,
      p_limit: PER_PAGE,
      p_offset: (page - 1) * PER_PAGE,
    }),
  ])

  const questions = rows ?? []
  // The total rides on every row; an empty page legitimately means zero.
  const total = questions.length > 0 ? Number(questions[0].total_count) : 0
  // The database stops counting at 5,000 rather than scanning the whole bank to render one
  // page of it — measured at 100,000 questions that was the difference between 11ms and 383ms.
  // Past the cap the exact figure is not information anybody uses, so it is not pretended to.
  const capped = questions.length > 0 && questions[0].count_capped === true
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))

  // Subjects belong to a category, so the picker only offers the ones that could apply. With
  // no category chosen it offers all of them and the database refuses a mismatch — the check
  // lives there because it is the only place that cannot be bypassed.
  const relevantSubjects = (subjects ?? []).filter(
    (s) => !domain || s.exam_category_id === domain
  )

  const carried = {
    q: query || undefined,
    status: status || undefined,
    domain: domain || undefined,
    subject: subject || undefined,
  }
  const backTo = `/admin/quiz?${new URLSearchParams(
    Object.entries({ ...carried, page: String(page) }).filter(([, v]) => v) as [string, string][]
  )}`

  return (
    <>
      {/* A GET form, so any view is a URL — which is what lets the dashboard link straight to
          "drafts in this domain" and what makes a filtered list shareable and bookmarkable. */}
      <form action="/admin/quiz" method="get" className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-56 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            name="q"
            defaultValue={query}
            placeholder="Search the question text"
            aria-label="Search questions"
            className="w-full rounded-md border border-black/8 py-2.5 pr-3 pl-9 text-base dark:border-white/14.5 dark:bg-zinc-950"
          />
        </div>
        <select name="domain" defaultValue={domain} className={`${selectClass} max-w-56`}>
          <option value="">All domains</option>
          {(domains ?? []).map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select name="subject" defaultValue={subject} className={`${selectClass} max-w-48`}>
          <option value="">All subjects</option>
          {relevantSubjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select name="status" defaultValue={status} className={`${selectClass} max-w-40`}>
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="retired">Retired</option>
        </select>
        <button type="submit" className={secondaryButtonClass}>Search</button>
        <span className="ml-auto text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
          {capped ? '5,000+' : total.toLocaleString('en-GB')} question{total === 1 ? '' : 's'}
          {capped && (
            <span className="ml-1 text-zinc-400">— narrow the filters for an exact count</span>
          )}
        </span>
      </form>

      {questions.length === 0 ? (
        <div className={`${cardClass} text-center`}>
          <p className="text-zinc-500 dark:text-zinc-400">
            {query ? `Nothing matches “${query}”.` : 'Nothing matches these filters.'}
          </p>
        </div>
      ) : (
        /* One form around the whole list. The checkboxes and both action bars live inside it,
           so a selection travels with whichever button is pressed and none of it needs client
           JavaScript — an unstyled checkbox list submits repeated `id` fields on its own. */
        <form className="flex flex-col gap-3">
          <input type="hidden" name="back" value={backTo} />

          <div className={`${cardClass} flex flex-wrap items-center gap-2 p-3`}>
            <span className="text-sm text-zinc-500 dark:text-zinc-400">With selected:</span>
            <button formAction={bulkSetStatus} name="status" value="published" className={secondaryButtonClass}>
              Publish
            </button>
            <button formAction={bulkSetStatus} name="status" value="draft" className={secondaryButtonClass}>
              To draft
            </button>
            <button formAction={bulkSetStatus} name="status" value="retired" className={secondaryButtonClass}>
              Retire
            </button>

            <span className="ml-2 flex items-center gap-2">
              <select name="subject_id" defaultValue="" className={`${selectClass} max-w-48`} aria-label="Subject to file under">
                <option value="">No subject</option>
                {relevantSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <button formAction={bulkSetSubject} className={secondaryButtonClass}>
                File
              </button>
            </span>
          </div>

          <ul className="flex flex-col gap-2">
            {questions.map((q) => (
              <li key={q.id} className={`${cardClass} flex items-start gap-3 p-3`}>
                <input
                  type="checkbox"
                  name="id"
                  value={q.id}
                  aria-label={`Select: ${q.stem.slice(0, 60)}`}
                  className="mt-1 shrink-0 accent-accent"
                />

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="line-clamp-2 text-sm text-zinc-950 dark:text-zinc-50">{q.stem}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_PILL[q.status]}`}>
                      {q.status}
                    </span>
                    <span>{q.category_name}</span>
                    {/* Said plainly rather than left blank, because "unfiled" is a state
                        somebody has to go and fix and a blank space is not a prompt. */}
                    <span className={q.subject_name ? '' : 'text-amber-600 dark:text-amber-400'}>
                      {q.subject_name ?? 'unfiled'}
                    </span>
                    <span className="tabular-nums">rating {Math.round(q.rating)}</span>
                    <span className="tabular-nums">
                      {q.times_answered > 0
                        ? `${Math.round((q.times_correct / q.times_answered) * 100)}% of ${q.times_answered}`
                        : 'unplayed'}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {/* formAction on a button inside the outer form, so these single-row actions
                      still work without nesting a form inside a form, which is invalid HTML
                      and silently drops the inner one. */}
                  <button
                    formAction={setQuestionStatus}
                    name="single"
                    value={`${q.id}:${NEXT_STATUS[q.status].next}`}
                    className={secondaryButtonClass}
                  >
                    {NEXT_STATUS[q.status].label}
                  </button>
                  <Link
                    href={`/admin/quiz/${q.id}/edit`}
                    aria-label="Edit question"
                    className={`${secondaryButtonClass} inline-flex items-center`}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Link>
                  <ConfirmDeleteButton
                    formAction={deleteQuestion}
                    name="single"
                    value={q.id}
                    confirmMessage="Delete this question? Attempts and flashcards referencing it go too."
                  />
                </div>
              </li>
            ))}
          </ul>
        </form>
      )}

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        basePath="/admin/quiz"
        searchParams={carried}
      />
    </>
  )
}
