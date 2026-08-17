import Link from 'next/link'

import { requireAdminPage } from '@/lib/auth'
import { cardClass } from '@/lib/ui'
import { createClient } from '@/lib/supabase/server'

/**
 * The dashboard is a set of counts that each answer "is there anything to do here".
 *
 * Two of them are highlighted rather than merely shown: flagged comments and draft questions.
 * Both are queues — something is sitting unattended until an admin looks — where the rest are
 * simply inventory. A number that means "act on me" should not look identical to one that
 * means "this exists".
 */
export default async function AdminPage() {
  await requireAdminPage()

  const supabase = await createClient()

  const [
    materials,
    blogPosts,
    unresolvedFlags,
    videos,
    questions,
    draftQuestions,
    notices,
    subscribers,
    liveRooms,
  ] = await Promise.all([
    supabase.from('materials').select('id', { count: 'exact', head: true }),
    supabase.from('blog_posts').select('id', { count: 'exact', head: true }),
    supabase
      .from('comment_flags')
      .select('id', { count: 'exact', head: true })
      .is('resolved_at', null),
    supabase.from('videos').select('id', { count: 'exact', head: true }),
    supabase.from('quiz_questions').select('id', { count: 'exact', head: true }),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'draft'),
    supabase.from('psc_notices').select('id', { count: 'exact', head: true }),
    supabase
      .from('vacancy_subscribers')
      .select('id', { count: 'exact', head: true })
      .not('confirmed_at', 'is', null),
    supabase
      .from('live_quizzes')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'ended'),
  ])

  const queues = [
    {
      href: '/admin/comments',
      label: 'Flagged comments',
      count: unresolvedFlags.count ?? 0,
      note: 'awaiting a decision',
    },
    {
      href: '/admin/quiz?status=draft',
      label: 'Draft questions',
      count: draftQuestions.count ?? 0,
      note: 'not yet playable',
    },
    {
      href: '/arena/live',
      label: 'Live rooms open',
      count: liveRooms.count ?? 0,
      note: 'lobby or running',
    },
  ]

  const inventory = [
    { href: '/admin/materials', label: 'Materials', count: materials.count ?? 0 },
    { href: '/admin/blog', label: 'Blog posts', count: blogPosts.count ?? 0 },
    { href: '/admin/quiz', label: 'Quiz questions', count: questions.count ?? 0 },
    { href: '/admin/videos', label: 'Videos', count: videos.count ?? 0 },
    { href: '/vacancies', label: 'PSC notices', count: notices.count ?? 0 },
    { href: '/admin/vacancy-subscribers', label: 'Vacancy subscribers', count: subscribers.count ?? 0 },
  ]

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Admin dashboard</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium tracking-wide text-zinc-400 uppercase">Needs attention</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {queues.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className={`${cardClass} transition-colors hover:border-black/20 dark:hover:border-white/30 ${
                card.count > 0 ? 'border-accent/40' : ''
              }`}
            >
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{card.label}</p>
              <p
                className={`mt-1 text-3xl font-semibold ${
                  card.count > 0 ? 'text-accent' : 'text-zinc-950 dark:text-zinc-50'
                }`}
              >
                {card.count}
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">{card.note}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium tracking-wide text-zinc-400 uppercase">Content</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {inventory.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className={`${cardClass} transition-colors hover:border-black/20 dark:hover:border-white/30`}
            >
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{card.label}</p>
              <p className="mt-1 text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
                {card.count}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
