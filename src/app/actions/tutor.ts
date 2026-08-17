'use server'

import { askTutor } from '@/lib/gemini'
import { getCurrentProfile } from '@/lib/auth'

export type TutorState = {
  question?: string
  answer?: string
  error?: string
}

/**
 * Signed-in only, and not because the answer is private — it is a rate limit with a name.
 * An open endpoint that forwards text to a paid model is somebody else's free API.
 */
export async function askAssistant(
  _prevState: TutorState,
  formData: FormData
): Promise<TutorState> {
  const profile = await getCurrentProfile()
  if (!profile) return { error: 'Sign in to ask the assistant.' }

  const question = ((formData.get('question') as string) ?? '').trim()
  const result = await askTutor(question)

  if (!result.ok) return { question, error: result.error }
  return { question, answer: result.answer }
}
