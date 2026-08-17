# Study roadmaps

A roadmap answers the first question a candidate actually asks: *what do I study, and in what
order?* It is a path of stages, with topics branching off each stage, where every node can
point at material that already exists on the site. Signed-in readers get a record of what
they have finished, what they are on, and what they chose to skip.

## Why it is shaped this way

roadmap.sh — the obvious reference — positions every node by hand in a bespoke visual editor.
That editor is most of the product, and the result becomes a pan-and-zoom canvas on a phone,
which is where most of this audience reads.

So the shape here comes from the data, not from coordinates: a node with no parent is a stage
on the spine, and anything else hangs off the stage it names. Layout is ordinary flow —
borders and flexbox — which stacks on a narrow screen for free and gives a screen reader an
ordered list of stages with their topics nested inside. That is what the diagram was trying
to say anyway.

Free positioning stays possible later by adding coordinates to `roadmap_nodes`. Nothing here
forecloses it.

## Data model

| Table | What it holds |
| --- | --- |
| `roadmaps` | The path itself: slug, title, summary, intro, exam category, status, `node_count` |
| `roadmap_nodes` | Stages and topics. `parent_id is null` means a stage; `position` orders siblings |
| `roadmap_resources` | What a node points at — a material, a blog post, or an external link |
| `roadmap_progress` | One row per reader per node: `learning`, `done` or `skipped` |

Three enums: `roadmap_status` (draft / published / archived), `roadmap_node_kind` (stage /
topic / optional), `roadmap_progress_state` (learning / done / skipped).

A few decisions worth knowing:

- **`node_count` is denormalised** onto `roadmaps` and recomputed by a `SECURITY DEFINER`
  trigger, so a card can say "24 topics" without counting rows. It is recomputed rather than
  incremented because deleting a stage cascades to its children — one statement, several
  rows, no single delta to add.
- **A resource names exactly one target.** A check constraint enforces
  `material_id + blog_post_id + url = 1`, so the renderer reads as three cases rather than a
  hierarchy of fallbacks. A bare URL must carry a label; an internal link may omit one and
  fall back to the item's own title, which cannot go stale.
- **`optional` is a node kind, not a boolean.** It changes how the node is drawn (dashed) and
  how it reads. A fourth kind later — `milestone`, say — should not mean a second boolean.

## Row-level security

- `roadmaps`, `roadmap_nodes`, `roadmap_resources` — readable by everyone once the roadmap is
  not a draft, writable only by admins. Nodes and resources ask the roadmap rather than
  repeating its rule, so there is one place to change.
- `roadmap_progress` — your own rows and nobody else's, for select, insert, update and
  delete. Nobody can read another reader's progress, and there is no public counter derived
  from it.

Archived roadmaps stay readable so an old link does not break; they just leave the listing.

## Routes

| Route | Who | Notes |
| --- | --- | --- |
| `/roadmaps` | Everyone | Cards, with a completion bar when signed in |
| `/roadmaps/[slug]` | Everyone | The path. Progress controls appear only when signed in |
| `/admin/roadmaps` | Admin | List, publish state, delete |
| `/admin/roadmaps/new`, `/[id]/edit` | Admin | Title, slug, summary, intro, category, status, order |
| `/admin/roadmaps/[id]/nodes` | Admin | The outline builder |

## Caching

Roadmap content is public and identical for every visitor, so it is read through the
cookie-free client in `src/lib/supabase/public.ts` inside `use cache` scopes — see
`src/lib/queries/roadmaps.ts`. Two tags in `src/lib/cache-tags.ts`:

- `roadmaps` — the listing and the sitemap
- `roadmap:<slug>` — one path

Admin actions call `updateTag` for both. Renaming a roadmap invalidates the old slug's entry
too, since the URL changes.

**Progress is never cached.** It is per-reader, read at request time through the session
client, and merged over the cached content. Putting it in a cache entry would show one
reader's progress to another.

**Drafts are never cached either**, because the cached queries exclude them. Opening a draft's
public URL falls through to the session client, where RLS decides — so an admin can preview a
roadmap before publishing it, and sees a "Draft — only you can see this" badge, while everyone
else gets a 404.

## Authoring a roadmap

1. **Admin → Roadmaps → New roadmap.** Title and summary are what appear on the card. It
   starts as a draft, invisible to visitors.
2. Saving lands you on **the path builder**.
3. **Add a stage** — the numbered steps down the spine, e.g. "Build the foundation", then
   "Practise under time".
4. **Add topics under each stage.** Mark one *Optional* if it is genuinely skippable; it
   renders dashed and reads as a choice rather than a gap.
5. **Attach resources** to any node: pick a published material or blog post, or paste a link
   with a label. Unpublished materials are dropped at render time rather than linked, so the
   roadmap never sends a reader somewhere RLS will refuse them.
6. **Reorder** with the up/down arrows. They swap positions with the neighbour — deliberately
   not drag-and-drop, so the builder keeps working before hydration and without JavaScript.
7. **Publish** from the roadmap settings page when it is ready.

## What the three progress states mean

- **Learning** — started, not finished. Counts towards neither.
- **Done** — finished.
- **Skipped** — deliberately not doing this one.

**Skipped counts towards completion**, along with done. Someone who has decided an optional
subject is not for them has finished deciding about it; leaving it to hold the bar below 100%
forever would punish them for taking an option the roadmap itself offers.

Pressing the state a node already holds clears it, which is how a reader takes back a
"skipped" without a fourth button for it.

## Implementation notes

- Progress writes go **straight to Supabase from the browser**, the way
  `src/components/like-button.tsx` does — not through a Server Action. A roadmap page holds
  tens of these controls, and a Server Action re-renders the whole route for one click. RLS
  is the gate either way.
- `buildRoadmapTree()` in `src/lib/roadmaps.ts` turns flat rows into stages with children.
  An orphan — a child whose parent is missing — is promoted to the spine rather than dropped:
  showing a topic in the wrong place is recoverable, losing it silently is not.
