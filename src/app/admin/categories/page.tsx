import { X } from 'lucide-react'

import { ConfirmDeleteButton } from '@/components/confirm-delete-button'
import { requireAdminPage } from '@/lib/auth'
import { cardClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

import { CategoryForm } from './category-form'
import { SubjectForm } from './subject-form'
import { deleteCategory, deleteSubject } from './actions'

export default async function AdminCategoriesPage() {
  await requireAdminPage()

  const supabase = await createClient()

  const [{ data: categories }, { data: subjects }] = await Promise.all([
    supabase.from('exam_categories').select('id, name, slug').order('name'),
    supabase.from('subjects').select('id, name, exam_category_id').order('name'),
  ])

  const subjectsByCategory = new Map<string, { id: string; name: string }[]>()
  for (const subject of subjects ?? []) {
    const list = subjectsByCategory.get(subject.exam_category_id) ?? []
    list.push(subject)
    subjectsByCategory.set(subject.exam_category_id, list)
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
        Exam categories & subjects
      </h1>

      <section className={cardClass}>
        <CategoryForm />
      </section>

      <section className={cardClass}>
        <SubjectForm categories={categories ?? []} />
      </section>

      <section className="flex flex-col gap-4">
        {(categories ?? []).length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No exam categories yet. Add one above to get started.
          </p>
        )}
        {(categories ?? []).map((category) => (
          <div key={category.id} className={cardClass}>
            <div className="flex items-center justify-between">
              <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{category.name}</h2>
              <form action={deleteCategory}>
                <input type="hidden" name="id" value={category.id} />
                <ConfirmDeleteButton
                  confirmMessage={`Delete "${category.name}"? Its subjects will be removed and any materials in it will be uncategorized.`}
                >
                  Delete category
                </ConfirmDeleteButton>
              </form>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(subjectsByCategory.get(category.id) ?? []).map((subject) => (
                <li
                  key={subject.id}
                  className="flex items-center gap-2 rounded-full border border-black/8 py-1 pr-1 pl-3 text-sm dark:border-white/14.5"
                >
                  {subject.name}
                  <form action={deleteSubject}>
                    <input type="hidden" name="id" value={subject.id} />
                    <button
                      type="submit"
                      aria-label={`Delete ${subject.name}`}
                      className="rounded-full p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950 dark:hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </li>
              ))}
              {(subjectsByCategory.get(category.id) ?? []).length === 0 && (
                <li className="text-sm text-zinc-400 dark:text-zinc-500">No subjects yet</li>
              )}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
