'use server'

import { redirect } from 'next/navigation'

import { createClient } from '@/lib/supabase/server'

/**
 * Thin wrappers over the live-room functions, for the same reason the solo ones are thin:
 * scoring, the deadline and who may advance the room are all decided in the database, where
 * a participant cannot reach them.
 */

export type LiveState = {
  status: 'lobby' | 'running' | 'ended'
  currentIndex: number
  total: number
  title: string
  code: string
  isHost: boolean
  stem: string | null
  options: string[] | null
  deadline: string | null
  secondsPerQuestion: number
  alreadyAnswered: boolean
  answeredCount: number
  participantCount: number
}

export type LiveStanding = {
  userId: string
  displayName: string | null
  score: number
  correct: number
}

export async function createLiveRoom(formData: FormData): Promise<void> {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('live_create', {
    p_exam_category_id: formData.get('exam_category_id') as string,
    p_title: (formData.get('title') as string) || 'Live quiz',
    p_count: Number(formData.get('count') ?? 10),
    p_seconds: Number(formData.get('seconds') ?? 30),
  })

  const room = data?.[0]
  if (error || !room) redirect('/arena/live?error=create')

  redirect(`/arena/live/${room.code}`)
}

export async function joinLiveRoom(formData: FormData): Promise<void> {
  const code = ((formData.get('code') as string) || '').trim().toUpperCase()
  const supabase = await createClient()

  const { error } = await supabase.rpc('live_join', { p_code: code })
  if (error) redirect(`/arena/live?error=join&code=${encodeURIComponent(code)}`)

  redirect(`/arena/live/${code}`)
}

export async function getLiveState(quizId: string): Promise<LiveState | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('live_state', { p_quiz_id: quizId })
  if (error) return null

  const row = data?.[0]
  if (!row) return null

  return {
    status: row.status,
    currentIndex: row.current_index,
    total: row.total,
    title: row.title,
    code: row.code,
    isHost: row.is_host,
    stem: row.stem,
    options: row.options,
    deadline: row.deadline,
    secondsPerQuestion: row.seconds_per_question,
    alreadyAnswered: row.already_answered,
    answeredCount: row.answered_count,
    participantCount: row.participant_count,
  }
}

export async function answerLive(
  quizId: string,
  choice: number
): Promise<{ isCorrect: boolean; correctIndex: number; points: number; explanation: string | null } | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('live_answer', {
    p_quiz_id: quizId,
    p_choice: choice,
  })

  if (error) return null
  const row = data?.[0]
  if (!row) return null

  return {
    isCorrect: row.is_correct,
    correctIndex: row.correct_index,
    points: row.points,
    explanation: row.explanation,
  }
}

export async function advanceLive(quizId: string): Promise<void> {
  const supabase = await createClient()
  await supabase.rpc('live_advance', { p_quiz_id: quizId })
}

export async function endLive(quizId: string): Promise<void> {
  const supabase = await createClient()
  await supabase.rpc('live_end', { p_quiz_id: quizId })
}

export async function getStandings(quizId: string): Promise<LiveStanding[]> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('live_standings', { p_quiz_id: quizId })

  return (data ?? []).map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    score: row.score,
    correct: row.correct,
  }))
}
