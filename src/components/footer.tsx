import Link from 'next/link'
import { cacheLife } from 'next/cache'
import { Mail, Swords } from 'lucide-react'

import { FooterContact } from '@/components/footer-contact'
import { FooterMotifs } from '@/components/footer-motifs'
import { Logo } from '@/components/logo'
import {
  FacebookIcon,
  InstagramIcon,
  LinkedinIcon,
  TiktokIcon,
  YoutubeIcon,
} from '@/components/social-icons'
import { contact, socialLinks } from '@/lib/seo'

/**
 * What the site actually does, said as services rather than as a list of routes.
 *
 * The footer previously had three links under "Explore" and one under "Account", which
 * described the navigation rather than the product — somebody landing on a blog post from
 * search had no way to learn from it that any of this existed. Each entry now carries a line
 * saying what the thing is for, because a footer is the last place a visitor looks before
 * deciding there is nothing else here.
 */
const SERVICES = [
  { href: '/materials', label: 'Study materials', blurb: 'Sorted by exam and subject' },
  { href: '/roadmaps', label: 'Roadmaps', blurb: 'A route through the syllabus' },
  { href: '/vacancies', label: 'Vacancy alerts', blurb: 'PSC notices, translated' },
  { href: '/events', label: 'Events', blurb: 'Mock tests and sessions' },
  { href: '/blog', label: 'Blog', blurb: 'Guides and exam notes' },
]

/**
 * The Arena gets its own column.
 *
 * It is the only part of the product with several destinations a visitor might want
 * separately — you can want the badges without wanting to play right now — and folding it
 * into a single "Quiz Arena" link would hide four of them.
 */
const ARENA_LINKS = [
  { href: '/arena', label: 'Play a round' },
  { href: '/arena/compete', label: 'Leaderboards' },
  { href: '/badges', label: 'Badges' },
  { href: '/arena/flashcards', label: 'Flashcards' },
  { href: '/arena/assistant', label: 'AI assistant' },
]

// Which mark goes with which key. The URLs live in lib/seo.ts so the footer and the
// structured data cannot disagree about where the accounts are; adding an account is a
// one-line edit there, and the icon appears here on its own.
const SOCIAL_LINKS = [
  { href: socialLinks.facebook, label: 'Facebook', icon: FacebookIcon },
  { href: socialLinks.instagram, label: 'Instagram', icon: InstagramIcon },
  { href: socialLinks.tiktok, label: 'TikTok', icon: TiktokIcon },
  { href: socialLinks.youtube, label: 'YouTube', icon: YoutubeIcon },
  { href: socialLinks.linkedin, label: 'LinkedIn', icon: LinkedinIcon },
].filter((link) => Boolean(link.href))

/**
 * Cached so the copyright year can be read from the clock during prerendering. Everyone
 * sees the same year, and a daily lifetime is far more than enough to roll it over.
 */
export async function Footer() {
  'use cache'
  cacheLife('days')

  return (
    <footer className="relative overflow-hidden border-t border-black/[.08] dark:border-white/[.145]">
      <FooterMotifs />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-16 pb-20 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-20 sm:pb-24">
        <div className="flex flex-col gap-4">
          <Logo size={24} />
          <p className="max-w-xs text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
            Study materials, discussion, and preparation for Nepal&apos;s Lok Sewa
            Aayog exams.
          </p>
          {/* A plain mailto next to the contact form, not instead of it: the form is the
              path that works without a mail client configured, and this is the one that
              works for someone who would rather write from their own inbox and keep a copy
              of what they sent. */}
          <a
            href={`mailto:${contact.email}`}
            className="flex items-center gap-2 text-base text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            {contact.email}
          </a>
          {SOCIAL_LINKS.length > 0 && (
            <div className="flex items-center gap-2">
              {SOCIAL_LINKS.map(({ href, label, icon: Icon }) => (
                // These leave the site now that they are real URLs, so they open in a new
                // tab; `noopener` is what stops the opened page reaching back via
                // window.opener.
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-accent/10 hover:text-accent dark:text-zinc-400"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          )}
        </div>

        <nav className="flex flex-col gap-10 text-base sm:flex-row">
          <div className="flex flex-col gap-3">
            <span className="font-medium text-zinc-950 dark:text-zinc-50">What we do</span>
            {SERVICES.map((link) => (
              <Link key={link.href} href={link.href} className="group flex flex-col">
                <span className="text-zinc-600 group-hover:text-zinc-950 dark:text-zinc-300 dark:group-hover:text-zinc-50">
                  {link.label}
                </span>
                <span className="text-sm text-zinc-400 dark:text-zinc-500">{link.blurb}</span>
              </Link>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
              <Swords className="size-4 text-accent" aria-hidden="true" />
              Quiz Arena
            </span>
            {ARENA_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-zinc-50"
              >
                {link.label}
              </Link>
            ))}
            {/* The one line that says why the Arena is not just another quiz page. */}
            <p className="max-w-[15rem] pt-1 text-sm leading-relaxed text-zinc-400 dark:text-zinc-500">
              Questions rated by how people really answer them, so your standing means
              something.
            </p>
            <Link
              href="/login"
              className="pt-1 text-sm text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              Sign in
            </Link>
          </div>
        </nav>

        <FooterContact />
      </div>

      <div className="relative border-t border-black/[.08] dark:border-white/[.145]">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-zinc-400 sm:px-6 dark:text-zinc-500">
          © {new Date().getFullYear()} AceLoksewa. Built in Nepal, for Lok Sewa aspirants.
        </div>
      </div>
    </footer>
  )
}
