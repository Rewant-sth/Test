# Vacancy alerts

An email the moment the Public Service Commission publishes a new advertisement notice, plus
a page at `/vacancies` listing what it has published, dated the way the commission dates it.

## Where the data comes from

`psc.gov.np` is a Laravel + Vue single-page app. The document it serves for
`/category/notice-advertisement` is a 2.8KB shell:

```html
<body>
  <div id="front-psc"></div>
  <script type="module" src="/build/assets/app-*.js"></script>
</body>
```

There is no markup in it to parse. That rules out the usual scraping approach twice over —
cheerio or jsdom would find zero rows and report success, and a headless browser cannot run
in a Vercel function. Anything built on selectors here would also break on a CSS refactor.

What the SPA actually calls is a JSON API on the same host. The bundle sets
`window.axios.defaults.baseURL = window.location.origin + '/front'`, and the category route
requests:

```
GET https://psc.gov.np/front/category/notice-advertisement?page=1&search=&from_date=&to_date=&fiscal_year_id=
X-Requested-With: XMLHttpRequest
```

Each record carries `id`, `title`/`title_np`, `upload_date`, `upload_date_bs`, and a `files`
array with an absolute PDF URL. The feed is paginated ten to a page.

That makes the contract a schema rather than a set of selectors, so `src/lib/psc.ts` states
it in Zod. When upstream changes shape, ingestion fails with a parse error naming the field.
The alternative — a parser that silently yields empty titles — is the failure this feature
cannot afford, because "no new notices" is indistinguishable from "a quiet week".

The API is public, unauthenticated, and requested at one page an hour; `psc.gov.np/robots.txt`
is `Disallow:` with an empty value, permitting everything. But it is undocumented and carries
no compatibility promise, which is why a failed fetch returns HTTP 500 from the cron route:
that is what makes the run show as failed in Vercel's cron log instead of passing quietly.

## Dates

Nothing here converts between Bikram Sambat and Gregorian, and that is deliberate. The
commission publishes both — `upload_date` and `upload_date_bs` — so both are stored exactly
as received. BS↔AD conversion needs a hand-maintained table of month lengths per year, the
available libraries disagree at the edges, and the only date we would compute is one we
already have from the source.

`src/lib/nepali-date.ts` therefore only formats: Devanagari numerals, month names, and a
fallback to the Gregorian date for the rare row with no BS date.

## Why Vercel Cron and not a Supabase Edge Function

An Edge Function was the original idea, and it would work — the ingest is a `fetch` and a
`JSON.parse`. It was not chosen because this repo already runs the exact same pattern for
`/api/cron/event-review-emails`: Vercel Cron, `CRON_SECRET`, `createAdminClient()`,
`sendEmail()`. Adding Deno would mean a second deploy step, a duplicated set of environment
variables, no access to `@/lib/email` or `database.types`, and logs in a different dashboard.

The scraping half needs nothing Edge Functions offer that a route handler does not.

### But the schedule does come from Supabase

Vercel's Hobby plan caps cron jobs at one run per day, which is too slow for a deadline-bearing
notice. So the route stays on Vercel and the *clock* moved to Postgres: `pg_cron` fires hourly
and `pg_net` issues the request, with the bearer token read from Vault at call time rather than
written into the job body (`cron.job` is readable by anyone with database access).

The `vercel.json` entry remains at `0 4 * * *` as a safety net — if the pg_cron job is ever
disabled, ingestion degrades to daily instead of stopping.

The Vault secret is deliberately not created by the migration, since a migration in version
control is no place for one. Create it once:

```sql
select vault.create_secret('<CRON_SECRET from Vercel>', 'cron_secret', 'Bearer token for /api/cron/* routes');
```

Until it exists the job runs and the route answers 401 — a visible failure rather than a silent one.

## Delivery, and why it is a cursor

Each subscriber carries `notified_through`, compared against each notice's `discovered_at`.
There is no sent/unsent flag on the notice itself. One column buys three properties:

- **No backlog on signup.** `notified_through` is set at confirmation, so a new subscriber's
  first alert is the first notice published after they joined — not 169 archived ones.
- **Safe retries.** The cursor only advances after Resend accepts the message, so a failed
  send is retried for exactly that address on the next run and no other.
- **Safe interruption.** The run can be cut off anywhere — the time budget, a deploy, a
  timeout — without anyone being mailed twice.

One coupling to know about: `MAX_NOTICES_PER_ALERT` must stay above the number of rows one
run can insert. `discovered_at` defaults to `now()`, which is the transaction timestamp, so
every row from one run shares a value; a batch cut in the middle of one timestamp would skip
its remainder permanently, because the next query is a strict `>`. The cap is 15 against a
page size of 10.

Alerts are a digest — one email listing everything new — rather than one email per notice.
The commission often publishes several on the same day, and three messages inside a minute
is what gets a sending domain marked as spam.

## Filtering

`/vacancies` takes a free-text `?q=` and a multi-select `?k=` of curated keywords. Both search
`title` and `title_en` together, so "Kharidar" and "खरिदार" return the same 25 notices without
the visitor knowing which language the row was stored in.

Keywords combine the way faceted search normally does: terms within a group are alternatives,
and separate groups narrow each other. `Kharidar,Nayab Subba` returns 43; adding `Promotion`
from another group brings it to 26. One flat OR would have meant every extra chip widened the
result, which is the opposite of what picking two filters looks like it should do.

The chips are curated rather than derived — a top-terms query over the corpus returns
"notice", "regarding", "class" — and every one was checked to return results, so no chip is a
dead end. They are also what makes the filter injectable-safe: `?k=` values are looked up
against that list and anything else is dropped, so the terms reaching the query are never
user text. The typed `?q=` is escaped instead.

Every filter is a link, so a filtered view is shareable and works without JavaScript.

## Consent

Confirmed opt-in. Subscribing writes a pending row and sends one confirmation email; nothing
else is ever sent to an unconfirmed address. Alerts carry an unsubscribe link in the footer,
beside the line explaining why the mail arrived.

Both the confirm and the unsubscribe links land on a page with a button rather than acting on
the GET. Mail clients and corporate scanners fetch every link in a message before a human
sees it, so a state-changing GET would mean addresses confirming themselves — defeating the
point of double opt-in — and readers unsubscribed by their own spam filter. Scanners do not
submit forms.

Writes go through `SECURITY DEFINER` functions with no insert policy on the table, the same
shape as `record_contact_message`, so the rate limit cannot be bypassed and the token cannot
be chosen by the caller. The subscribe form reports the same success message for a new
address, an unconfirmed repeat, and one already on the list — distinguishing them on screen
would turn the box into a way to test whether an address is subscribed.

## First run

The mirror starts empty, so the first cron run seeds: it walks the whole feed (17 pages at
the time of writing, capped at 20), writes everything, moves any confirmed subscriber's
cursor past it, and sends nothing. Every run after that reads page one only — ten rows is
several weeks of a feed that gains a handful of entries a week.

To seed on demand rather than waiting for the schedule:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://aceloksewa.com/api/cron/psc-vacancies
```

## Files

| Path | What it is |
|---|---|
| `supabase/migrations/20260812101500_psc_vacancy_alerts.sql` | `psc_notices`, `vacancy_subscribers`, and the three RPCs |
| `src/lib/psc.ts` | The Zod-validated client for the commission's feed |
| `src/lib/nepali-date.ts` | Bikram Sambat formatting |
| `src/app/api/cron/psc-vacancies/route.ts` | Hourly ingest, then delivery |
| `src/app/actions/vacancy-alerts.ts` | Subscribe, confirm, unsubscribe |
| `src/app/vacancies/` | The listing page and the two token landing pages |

No new environment variables: `CRON_SECRET`, `RESEND_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`
are all already set for the event mail cycle.
