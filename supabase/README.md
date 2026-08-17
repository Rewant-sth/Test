# Database migrations

The schema lives in a hosted Supabase project; these files are the version-controlled
record of it. Filenames match the `version` and `name` recorded in
`supabase_migrations.schema_migrations`, so this directory and the project's own history
line up one to one.

## How they were produced

Every file was exported verbatim from the hosted project's migration history, in order.
Two deliberate departures from that export:

- **`20260729151837_add_authors.sql`** has an `alter table public.authors enable row level
  security` that the recorded migration lacks. RLS is enabled on the live table — it was
  switched on out-of-band — and without that line a replay would build the table with
  policies that never apply.
- **`20260801135553_comment_images_and_resource_links.sql`** hardcodes the project's
  storage hostname in a trigger. Replaying against a different project means updating that
  literal.

## Applying them

These were applied through the Supabase MCP tooling rather than the CLI, so nothing here
has been exercised as a from-scratch replay. Before trusting it to rebuild an environment,
run it against a scratch project first.

The bucket definitions (`materials`, `blog-images`, `thumbnails`, `comment-images`) insert
into `storage.buckets` directly, which is what the hosted project did; a local
`supabase start` stack handles buckets the same way.

## Generated types, and two deliberate edits to them

`src/lib/supabase/database.types.ts` is generated from the hosted schema. Two `Insert` columns
must then be relaxed to optional:

- `event_question_stars.event_id`
- `roadmap_progress.roadmap_id`

Both are `NOT NULL` but filled by a `BEFORE INSERT` trigger, so a caller must *not* supply
them. A type generator cannot see triggers and marks them required, which fails the build on
otherwise correct code.

**Regenerating is therefore two steps, not one:**

```bash
# 1. regenerate however you normally do (Supabase MCP, or the CLI)
# 2. always:
npm run types:patch
```

`scripts/patch-database-types.mjs` is idempotent, so running it twice is harmless, and it
exits non-zero if an anchor is missing — which means either the patch has drifted or the
schema changed, and both want a look rather than a silent no-op.

Separately, an RPC argument that `DEFAULT`s to `NULL` is generated as optional rather than
nullable, so call sites pass `undefined` (omit it) instead of `null`. The database fills the
default, so the outcome is identical.

## Things the schema assumes that are not in these files

- **Auth**: Google OAuth is configured in the Supabase dashboard, not here.
- **Realtime**: `alter publication supabase_realtime add table public.comments` is in
  `20260729125603`, but the publication itself is created by Supabase.
- **Secrets**: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` and
  `CONTACT_HASH_SALT` live in Vercel's environment, not in the database.
