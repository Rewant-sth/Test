#!/usr/bin/env node
/**
 * Reapplies the hand edits that `database.types.ts` needs after every regeneration.
 *
 * Two columns are NOT NULL in the schema but filled by a BEFORE INSERT trigger, so a caller
 * must not supply them. A type generator cannot see triggers and marks them required, which
 * fails the build on correct code. Forgetting this broke the build twice in one session, which
 * is what this script exists to stop.
 *
 * Idempotent: safe to run twice. Exits non-zero if an anchor is missing, because that means
 * either the patch has already drifted or the schema changed underneath it — both of which
 * want a human, not a silent no-op.
 *
 *   npm run types:patch
 */
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/lib/supabase/database.types.ts'

const PATCHES = [
  {
    table: 'event_question_stars',
    column: 'event_id',
    reason:
      'NOT NULL but filled by the event_question_stars_fill_event trigger, so callers must not send it.',
  },
  {
    table: 'roadmap_progress',
    column: 'roadmap_id',
    reason:
      'NOT NULL but derived from node_id by the roadmap_progress_fill_roadmap trigger.',
  },
]

let source = readFileSync(FILE, 'utf8')
let applied = 0
let alreadyDone = 0

for (const { table, column, reason } of PATCHES) {
  const tableAt = source.indexOf(`      ${table}: {`)
  if (tableAt === -1) {
    console.error(`✗ ${table}: table not found in ${FILE}`)
    process.exit(1)
  }

  // Only the Insert block. Row must keep the column required — it is always present when
  // reading — and Update already has it optional. Bounding the slice to Insert matters more
  // than it looks: an earlier version of this script bounded it at Update instead, so the
  // window covered Row as well, and since JavaScript's String.replace with a string pattern
  // rewrites only the FIRST match it relaxed Row and left Insert untouched. That broke reads,
  // failed to fix writes, and then reported "already in place" on the next run because the
  // marker it looks for was now present — in the wrong block.
  const insertAt = source.indexOf('        Insert: {', tableAt)
  const updateAt = source.indexOf('        Update: {', insertAt)
  if (insertAt === -1 || updateAt === -1) {
    console.error(`✗ ${table}: could not find the Insert block`)
    process.exit(1)
  }

  const block = source.slice(insertAt, updateAt)

  if (block.includes(`${column}?: string`)) {
    alreadyDone += 1
    continue
  }

  const required = `          ${column}: string\n`
  if (!block.includes(required)) {
    console.error(
      `✗ ${table}.${column}: expected a required "${column}: string" in Insert and found none.\n` +
        `  The schema may have changed — check whether the trigger still fills it.`
    )
    process.exit(1)
  }

  const relaxed =
    `          // Relaxed by hand (npm run types:patch). ${reason}\n` +
    `          ${column}?: string\n`

  source = source.slice(0, insertAt) + block.replace(required, relaxed) + source.slice(updateAt)
  applied += 1
}

writeFileSync(FILE, source)
console.log(
  `types:patch — ${applied} applied, ${alreadyDone} already in place (${PATCHES.length} total)`
)
