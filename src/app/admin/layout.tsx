import { Suspense } from 'react'
import Link from 'next/link'
import {
  CalendarDays,
  FileText,
  LayoutDashboard,
  Newspaper,
  Radio,
  Route,
  ShieldAlert,
  Tags,
  UserPen,
  Users,
  UsersRound,
  ListVideo,
  BrainCircuit,
  Swords,
} from 'lucide-react'
import { redirect } from 'next/navigation'

import { canReadParticipants, getCurrentProfile, type UserRole } from '@/lib/auth'

/**
 * `roles` is what the sidebar renders, not what protects the page — each page runs its own
 * requireAdminPage() / requireParticipantAccessPage(), and RLS sits under both. Hiding a
 * link an event_viewer cannot use is a courtesy, not a control.
 */
const NAV_ITEMS: {
  href: string
  label: string
  icon: typeof LayoutDashboard
  roles: readonly UserRole[]
}[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { href: '/admin/materials', label: 'Materials', icon: FileText, roles: ['admin'] },
  { href: '/admin/blog', label: 'Blog', icon: Newspaper, roles: ['admin'] },
  { href: '/admin/events', label: 'Events', icon: CalendarDays, roles: ['admin'] },
  { href: '/admin/roadmaps', label: 'Roadmaps', icon: Route, roles: ['admin'] },
  { href: '/admin/streams', label: 'Live streams', icon: Radio, roles: ['admin'] },
  { href: '/admin/videos', label: 'Videos', icon: ListVideo, roles: ['admin'] },
  { href: '/admin/quiz', label: 'Quiz questions', icon: BrainCircuit, roles: ['admin'] },
  { href: '/admin/competitions', label: 'Competitions', icon: Swords, roles: ['admin'] },
  {
    href: '/admin/participants',
    label: 'Participants',
    icon: Users,
    roles: ['admin', 'event_viewer'],
  },
  { href: '/admin/authors', label: 'Authors', icon: UserPen, roles: ['admin'] },
  { href: '/admin/categories', label: 'Categories & subjects', icon: Tags, roles: ['admin'] },
  { href: '/admin/comments', label: 'Moderation', icon: ShieldAlert, roles: ['admin'] },
  { href: '/admin/team', label: 'Team & roles', icon: UsersRound, roles: ['admin'] },
]

/**
 * Nothing under /admin is shareable between visitors — every page reads the session and
 * shows unpublished rows — so the whole segment is deferred to request time rather than
 * each page being taught to suspend individually.
 *
 * The sidebar used to prerender, but it now depends on the viewer's role, so it suspends
 * alongside the page rather than flashing links the viewer is not allowed to follow.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:flex-row sm:gap-10">
      <Suspense fallback={<AdminShellSkeleton />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  )
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile()

  if (!profile) {
    redirect('/login')
  }
  // event_viewer is let through to reach /admin/participants; every other page under this
  // layout turns it away itself.
  if (profile.role !== 'admin' && !canReadParticipants(profile)) {
    redirect('/')
  }

  const items = NAV_ITEMS.filter((item) => item.roles.includes(profile.role))

  return (
    <>
      <nav
        aria-label="Admin"
        className="-mx-4 flex shrink-0 gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:w-48 sm:flex-col sm:overflow-visible sm:px-0 sm:pb-0"
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-black/4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-zinc-50"
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </>
  )
}

function AdminShellSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6 sm:flex-row sm:gap-10" aria-hidden="true">
      <div className="flex shrink-0 gap-1 sm:w-48 sm:flex-col">
        <div className="h-9 w-28 rounded-md bg-black/[.06] sm:w-full dark:bg-white/[.08]" />
        <div className="h-9 w-28 rounded-md bg-black/[.06] sm:w-full dark:bg-white/[.08]" />
        <div className="h-9 w-28 rounded-md bg-black/[.06] sm:w-full dark:bg-white/[.08]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="h-8 w-56 rounded bg-black/[.06] dark:bg-white/[.08]" />
        <div className="h-24 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
        <div className="h-24 w-full rounded-xl bg-black/[.06] dark:bg-white/[.08]" />
      </div>
    </div>
  )
}
