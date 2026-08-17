/**
 * The roadmap that plays itself on the landing page.
 *
 * It is shaped like a real one — stages down a spine, topics branching off each — because
 * the demonstration is the pitch. The component walks it on a timer: a topic opens, its
 * material slides out, it is ticked off, and the walk moves on, so a visitor who never
 * touches the page still sees exactly what using a roadmap looks like.
 *
 * This is the file to edit when the content changes. Everything else — the order of the
 * walk, the progress bar, the branch sides, the hidden summary — is derived from this list,
 * and it is passed to the component as a prop so it could come from the database later.
 */

export type PreviewLink = {
  label: string
  /** Which icon sits beside it — the three kinds a real node can carry. */
  kind: 'material' | 'paper' | 'external'
}

export type PreviewTopic = {
  id: string
  label: string
  links: PreviewLink[]
  /** Drawn dashed and never ticked, like an optional topic on a real path. */
  optional?: boolean
}

export type PreviewStage = {
  id: string
  label: string
  /** The paid section: titles stay, the walk stops before it. */
  locked?: boolean
  topics: PreviewTopic[]
}

export const ROADMAP_INTRO = {
  /** Set vertically up the rail beside the path. Keep it short — it is a spine label. */
  eyebrow: 'Study roadmaps',
  heading: 'Know exactly what to study next',
  body: 'A path through the syllabus, with the material waiting on every step.',
}

export const PREVIEW_STAGES: PreviewStage[] = [
  {
    id: 'syllabus',
    label: 'Understand the syllabus',
    topics: [
      {
        id: 'read-syllabus',
        label: 'Read the official syllabus',
        links: [
          { label: 'Lok Sewa Aayog syllabus', kind: 'external' },
          { label: 'Unit checklist', kind: 'paper' },
        ],
      },
      {
        id: 'past-papers',
        label: 'Collect past papers',
        links: [{ label: 'Past papers, 5 years', kind: 'paper' }],
      },
    ],
  },
  {
    id: 'foundation',
    label: 'Build the foundation',
    topics: [
      {
        id: 'gk',
        label: 'General knowledge',
        links: [
          { label: 'Constitution notes', kind: 'material' },
          { label: 'Geography basics', kind: 'material' },
        ],
      },
      {
        id: 'nepali',
        label: 'Nepali language',
        links: [{ label: 'Grammar workbook', kind: 'material' }],
      },
      {
        id: 'computer',
        label: 'Computer basics',
        optional: true,
        links: [{ label: 'Office essentials', kind: 'material' }],
      },
    ],
  },
  {
    id: 'practise',
    label: 'Practise under time',
    locked: true,
    topics: [
      { id: 'mocks', label: 'Timed mock tests', links: [{ label: 'Mock set 1', kind: 'paper' }] },
      {
        id: 'answers',
        label: 'Answer writing',
        links: [{ label: 'Model answers', kind: 'material' }],
      },
    ],
  },
]

/** How long each topic stays open before the walk moves on. */
export const STEP_MS = 1300
/** The pause at the end of a lap, before it starts over. */
export const LAP_PAUSE_MS = 1800
