'use client'

import { useState } from 'react'

import { selectClass } from '@/lib/ui'

export type Domain = { id: string; name: string }
export type Subject = { id: string; name: string; exam_category_id: string }

/**
 * Where a competition's questions come from.
 *
 * Three shapes, and the form only ever shows the controls that apply to the one chosen —
 * a subject list beside a "mixed, all domains" option would be asking a question that has no
 * answer. The pruning is the only reason this is a client component; everything else on the
 * page is a plain server-rendered form.
 *
 * The subject list is filtered to the chosen domain rather than being fetched again per
 * domain: there are a handful of subjects per exam, so all of them travel once and the
 * narrowing is free. The database refuses a subject from the wrong domain regardless, because
 * that check has to hold whatever the form does.
 */
export function SourcePicker({
  domains,
  subjects,
}: {
  domains: Domain[]
  subjects: Subject[]
}) {
  const [scope, setScope] = useState<'domain' | 'subjects' | 'mixed'>('domain')
  const [domain, setDomain] = useState(domains[0]?.id ?? '')

  const relevant = subjects.filter((s) => s.exam_category_id === domain)

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <span className="text-sm text-zinc-600 dark:text-zinc-300">Draw questions from</span>

      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            ['domain', 'One domain', 'Everything published in it'],
            ['subjects', 'Chosen subjects', 'A few topics inside one domain'],
            ['mixed', 'Mixed', 'Anything published, any domain'],
          ] as const
        ).map(([value, label, detail]) => (
          <label
            key={value}
            className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-black/8 px-3 py-2.5 transition-colors has-checked:border-accent/60 has-checked:bg-accent/5 dark:border-white/14.5"
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="scope"
                value={value}
                checked={scope === value}
                onChange={() => setScope(value)}
                className="accent-accent"
              />
              <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">{label}</span>
            </span>
            <span className="pl-6 text-xs text-zinc-400">{detail}</span>
          </label>
        ))}
      </div>

      {scope !== 'mixed' && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-zinc-600 dark:text-zinc-300">Domain</span>
          <select
            name="exam_category_id"
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            className={selectClass}
          >
            {domains.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </label>
      )}

      {scope === 'subjects' && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-zinc-600 dark:text-zinc-300">
            Subjects <span className="text-zinc-400">— tick at least one</span>
          </span>
          {relevant.length === 0 ? (
            // Said rather than shown as an empty box, because an empty list looks like a
            // loading failure and this is a real state: nothing has been filed under a subject
            // in this domain yet.
            <p className="rounded-lg border border-amber-300/50 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
              No subjects in this domain yet. File some questions under a subject on the Quiz
              questions page first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {relevant.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-black/8 px-3 py-2 text-sm transition-colors has-checked:border-accent/60 has-checked:bg-accent/5 dark:border-white/14.5"
                >
                  <input type="checkbox" name="subject_ids" value={s.id} className="accent-accent" />
                  <span className="text-zinc-950 dark:text-zinc-50">{s.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
