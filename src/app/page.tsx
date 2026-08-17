import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarCheck,
  FolderTree,
  MessagesSquare,
} from 'lucide-react'

import { ArenaShowcase } from '@/components/arena-showcase'
import { AuthorsSlider } from '@/components/authors-slider'
import { FeaturedEvent, type FeaturedEventData } from '@/components/events/featured-event'
import { HeroBackdrop } from '@/components/hero-backdrop'
import { RoadmapShowcase } from '@/components/roadmap/roadmap-showcase'
import { ScrollReveal } from '@/components/scroll-reveal'
import { StreamStrip } from '@/components/streams/stream-strip'
import { VacancyHighlights } from '@/components/vacancy-highlights'
import { VideoHighlights } from '@/components/video-highlights'
import { getFeaturedAuthors } from '@/lib/queries/authors'
import { getLatestBlogPosts } from '@/lib/queries/blog'
import { getFeaturedEvent } from '@/lib/queries/events'
import { getNextStream } from '@/lib/queries/streams'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/lib/ui'

const VALUE_PROPS = [
  {
    icon: FolderTree,
    title: 'Organized by exam',
    body: 'Materials sorted by exam category and subject, so you always know exactly what to study next.',
  },
  {
    icon: MessagesSquare,
    title: "Ask, don't guess",
    body: 'Stuck on something? Ask right on the material and get help from others preparing alongside you.',
  },
  {
    icon: CalendarCheck,
    title: 'Always current',
    body: 'Every material is tagged by year — content that falls behind the syllabus gets flagged, not hidden.',
  },
]

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      {/* Featured event — a strip above the hero, and part of the prerendered shell.
          It used to sit behind `<Suspense fallback={null}>` with `connection()` deferring
          the clock, so it arrived after first paint and pushed the hero down every time
          you landed here. With the clock moved inside the cached query there is nothing
          left to defer, so no boundary and nothing to stream. */}
      {/* Two bars, deliberately. A stream and an event are different things to a visitor —
          one is a link to watch, the other a session to register for — so each keeps its own
          strip even when the stream is of that event. The stream goes first: it is the more
          time-sensitive of the two, and once it is live it should be the first thing here. */}
      <NextStreamBar />
      <FeaturedEventBar />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <HeroBackdrop />
        <div
          className="absolute top-1/4 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-accent/[0.06] blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-4 py-28 text-center sm:py-40">
          <span
            className="animate-fade-up text-sm font-medium tracking-[0.14em] text-accent uppercase"
            style={{ animationDelay: '0ms' }}
          >
            For Nepal&apos;s Lok Sewa Aayog exams
          </span>
          <h1
            className="animate-fade-up text-5xl leading-[1.05] font-semibold tracking-tight text-balance text-zinc-950 sm:text-6xl dark:text-zinc-50"
            style={{ animationDelay: '80ms' }}
          >
            Everything you need to <span className="font-bold">ace</span> Loksewa.
          </h1>
          <p
            className="animate-fade-up max-w-xl text-balance text-zinc-600 sm:text-lg dark:text-zinc-400"
            style={{ animationDelay: '160ms' }}
          >
            Curated study materials, real community discussion, and content
            that stays current with the syllabus — all in one place.
          </p>
          <div
            className="animate-fade-up flex flex-col gap-3 pt-2 sm:flex-row"
            style={{ animationDelay: '240ms' }}
          >
            <Link href="/materials" className={`${primaryButtonClass} px-6 py-3 text-base`}>
              Browse materials
            </Link>
            <Link href="/roadmaps" className={`${secondaryButtonClass} px-6 py-3 text-base`}>
              Follow a roadmap
            </Link>
          </div>
        </div>
      </section>

      {/* Vacancies — directly under the hero because it is the most time-sensitive thing on
          the page: a notice has a deadline, everything below it does not. Reads from cached
          rows, so it costs the shell nothing. */}
      <Suspense fallback={null}>
        <VacancyHighlights />
      </Suspense>

      {/* Videos — an admin-curated shortlist. Below the vacancies because a deadline beats a
          video, and above the roadmap because it is the lighter thing to land on next. */}
      <Suspense fallback={null}>
        <VideoHighlights />
      </Suspense>

      {/* Roadmaps — the pitch cycles through what they do. Client-side, and below the hero
          rather than inside it, so the hero itself stays in the static shell. */}
      <RoadmapShowcase />

      {/* The Arena. Everything above this is something to read; this is the one thing on the
          page you do, so it gets a band of its own rather than a card in a row of three.
          Placed after the roadmap because a roadmap answers "what should I study" and the
          Arena answers "how am I actually doing" — which is the question you have second. */}
      <ArenaShowcase />

      {/* Value props */}
      <section className="bg-gradient-to-b from-zinc-50 to-white dark:from-zinc-950/60 dark:to-black">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-4 py-24 sm:grid-cols-3 sm:px-6">
          {VALUE_PROPS.map(({ icon: Icon, title, body }, i) => (
            <ScrollReveal key={title} delay={i * 90}>
              <div
                className={`${cardClass} flex h-full flex-col gap-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/[.05] dark:hover:shadow-black/25`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-medium text-zinc-950 dark:text-zinc-50">{title}</h2>
                <p className="text-base leading-relaxed text-zinc-500 dark:text-zinc-400">{body}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Featured authors */}
      <FeaturedAuthors />

      {/* From the blog */}
      <LatestPosts />

      {/* Closing CTA */}
      <section>
        <ScrollReveal className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-4 py-24 text-center sm:px-6">
          <h2 className="text-2xl font-semibold text-balance text-zinc-950 sm:text-3xl dark:text-zinc-50">
            Start preparing today.
          </h2>
          <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
            Free to browse. Sign in with Google to join the discussion.
          </p>
          <Link href="/materials" className={`${primaryButtonClass} px-6 py-3 text-base`}>
            Browse materials
          </Link>
        </ScrollReveal>
      </section>
    </div>
  )
}

async function NextStreamBar() {
  const stream = await getNextStream()
  if (!stream) return null

  return <StreamStrip stream={stream} />
}

async function FeaturedEventBar() {
  const featured = await getFeaturedEvent()
  if (!featured) return null

  return <FeaturedEvent event={featured.event as FeaturedEventData} phase={featured.phase} />
}

async function FeaturedAuthors() {
  const authors = await getFeaturedAuthors()
  if (authors.length === 0) return null

  return (
    <section>
      <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
        <ScrollReveal className="mb-10 max-w-lg">
          <h2 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            Who&apos;s behind AceLoksewa
          </h2>
          <p className="mt-2 text-lg text-zinc-500 dark:text-zinc-400">
            Real people writing and curating every material and post.
          </p>
        </ScrollReveal>
        <ScrollReveal>
          <AuthorsSlider authors={authors} />
        </ScrollReveal>
      </div>
    </section>
  )
}

async function LatestPosts() {
  const posts = await getLatestBlogPosts(3)
  if (posts.length === 0) return null

  return (
    <section className="bg-gradient-to-b from-zinc-50 to-white dark:from-zinc-950/60 dark:to-black">
      <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
        <ScrollReveal className="mb-10 flex items-end justify-between gap-4">
          <h2 className="text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            From the blog
          </h2>
          <Link
            href="/blog"
            className="flex shrink-0 items-center gap-1 text-base font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            All posts
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </ScrollReveal>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {posts.map((post, i) => (
            <ScrollReveal key={post.id} delay={i * 90}>
              <Link
                href={`/blog/${post.slug}`}
                className={`${cardClass} flex h-full flex-col gap-3 p-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/[.05] dark:hover:shadow-black/25`}
              >
                {post.thumbnail_url ? (
                  <Image
                    src={post.thumbnail_url}
                    alt=""
                    width={512}
                    height={288}
                    sizes="(min-width: 640px) 20rem, 100vw"
                    className="aspect-video w-full rounded-t-xl object-cover"
                  />
                ) : (
                  <div className="aspect-video w-full rounded-t-xl bg-zinc-100 dark:bg-zinc-800" />
                )}
                <div className="flex flex-1 flex-col gap-1.5 p-5 pt-1">
                  <h3 className="line-clamp-2 text-lg font-medium text-zinc-950 dark:text-zinc-50">
                    {post.title}
                  </h3>
                  <p className="line-clamp-2 text-base text-zinc-500 dark:text-zinc-400">
                    {post.excerpt}
                  </p>
                  <span className="mt-auto pt-2 text-sm text-zinc-400">
                    {new Date(post.published_at!).toLocaleDateString()}
                  </span>
                </div>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
