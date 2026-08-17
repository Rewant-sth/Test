import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireAdminPage } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

import { QuestionForm } from '../../question-form'
import { updateQuestion } from '../../actions'

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage()

  const { id } = await params
  const supabase = await createClient()

  const [{ data: question }, { data: domains }] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('id, exam_category_id, stem, options, correct_index, explanation, hint, source, rating, status, times_served, times_correct')
      .eq('id', id)
      .maybeSingle(),
    supabase.from('exam_categories').select('id, name').order('name'),
  ])

  if (!question) notFound()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Edit question</h1>
        <Link href="/admin/quiz" className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
          ← Back to questions
        </Link>
      </div>

      {question.times_served > 0 && (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Answered {question.times_served} time{question.times_served === 1 ? '' : 's'},{' '}
          {Math.round((question.times_correct / question.times_served) * 100)}% correct — its
          rating of {Math.round(question.rating)} is measured, not guessed.
        </p>
      )}

      <QuestionForm action={updateQuestion} domains={domains ?? []} values={question} />
    </div>
  )
}
