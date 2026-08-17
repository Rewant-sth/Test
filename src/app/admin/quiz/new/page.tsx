import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { QuestionForm } from '../question-form'
import { createQuestion } from '../actions'

export default async function NewQuestionPage() {
  await requireAdminPage()

  const supabase = await createClient()
  const { data: domains } = await supabase.from('exam_categories').select('id, name').order('name')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New question</h1>
        <Link href="/admin/quiz" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to questions
        </Link>
      </div>
      <QuestionForm action={createQuestion} domains={domains ?? []} submitLabel="Add question" />
    </div>
  )
}
