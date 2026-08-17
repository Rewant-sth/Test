-- Hourly trigger for the vacancy ingest, run from Postgres rather than from Vercel.
--
-- Vercel's Hobby plan caps cron jobs at one run per day, and a vacancy notice is worth
-- knowing about sooner than that. pg_cron is already sitting in the same project as the
-- data, costs nothing, and gives the schedule we actually want. The daily entry left in
-- vercel.json stays as a safety net: if this job is ever disabled, ingestion degrades to
-- once a day instead of stopping.
--
-- The request is fire-and-forget. pg_net queues it and never looks at the response, so a
-- slow run on the Vercel side cannot hold a database worker open. The route is idempotent
-- and its own budget bounds it, which is what makes that safe.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- The bearer token is read from Vault at call time rather than baked into the job body.
-- cron.job is world-readable to anyone with database access, and a schedule definition is
-- not a place to keep a secret.
--
-- The secret itself is NOT created here — a migration in version control is also not a
-- place to keep one. Create it once, by hand:
--
--   select vault.create_secret('<CRON_SECRET from Vercel>', 'cron_secret', 'Bearer token for /api/cron/* routes');
--
-- Until it exists the job still runs and the route answers 401, which is the visible,
-- harmless failure mode rather than a silent one.

select cron.unschedule('psc-vacancy-ingest')
where exists (select 1 from cron.job where jobname = 'psc-vacancy-ingest');

select cron.schedule(
  'psc-vacancy-ingest',
  -- Quarter past, to stay clear of the top of the hour when everyone else's jobs fire.
  '15 * * * *',
  $job$
  select net.http_get(
    url := 'https://aceloksewa.com/api/cron/psc-vacancies',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
        ''
      )
    ),
    -- Generous, but well under the route's own 300s ceiling. pg_net giving up does not
    -- stop the function: the send loop stamps progress as it goes, so whatever it reached
    -- stays done and the next run continues from there.
    timeout_milliseconds := 120000
  );
  $job$
);
