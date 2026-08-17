'use client'

import { useActionState } from 'react'
import { Sparkles } from 'lucide-react'

import { askAssistant, type TutorState } from '@/app/actions/tutor'
import { Mascot } from '@/components/quiz/mascot'
import { SubmitButton } from '@/components/submit-button'
import { cardClass, inputClass } from '@/lib/ui'

const EXAMPLES = [
  'Why is the maximum bending moment wL²/8 for a simply supported beam?',
  'Explain the difference between temporary and permanent hardness of water.',
  'How do I calculate simple interest quickly in the exam?',
  'What is the difference between camber and superelevation?',
]

export function AssistantForm() {
  const [state, formAction, pending] = useActionState<TutorState, FormData>(askAssistant, {})

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className={`${cardClass} flex flex-col gap-3`}>
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <textarea
          id="question"
          name="question"
          required
          rows={3}
          maxLength={1000}
          defaultValue={state.question}
          placeholder="Ask anything you are stuck on — a formula, a concept, a past-paper question."
          className={inputClass}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton>
            <Sparkles className="mr-1.5 inline size-4" aria-hidden="true" />
            Ask
          </SubmitButton>
          <span className="text-xs text-zinc-400">
            Nothing you ask is stored.
          </span>
        </div>
      </form>

      {pending && (
        <div className={`${cardClass} flex items-center gap-3`}>
          <Mascot pose="thinking" size="sm" bob />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Working it out…</p>
        </div>
      )}

      {state.error && !pending && (
        <p role="alert" className={`${cardClass} text-sm text-red-600 dark:text-red-400`}>
          {state.error}
        </p>
      )}

      {state.answer && !pending && (
        <article className={`${cardClass} flex gap-4`}>
          <Mascot pose="hint" size="sm" />
          <div className="flex min-w-0 flex-col gap-3">
            {state.answer.split(/\n{2,}/).map((paragraph, index) => (
              <p key={index} className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                {paragraph}
              </p>
            ))}
            {/* Said every time, not once in a footer. An explanation that reads well is exactly
                the kind a candidate will not think to double-check. */}
            <p className="border-t border-black/8 pt-3 text-xs text-zinc-400 dark:border-white/14.5">
              Written by a language model. It explains reasoning well and gets specifics wrong —
              check anything about current rules, rates or deadlines against the commission&rsquo;s
              own notice.
            </p>
          </div>
        </article>
      )}

      {!state.answer && !pending && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
            Try one of these
          </p>
          <ul className="flex flex-col gap-2">
            {EXAMPLES.map((example) => (
              <li key={example}>
                {/* A form each rather than JavaScript filling the textarea: one click asks the
                    question, and it still works if the page never hydrates. */}
                <form action={formAction}>
                  <input type="hidden" name="question" value={example} />
                  <button
                    type="submit"
                    className="w-full rounded-lg border border-black/8 px-3 py-2 text-left text-sm text-zinc-600 transition-colors hover:border-accent/40 hover:text-zinc-950 dark:border-white/14.5 dark:text-zinc-300 dark:hover:text-zinc-50"
                  >
                    {example}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
