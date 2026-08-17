-- Stop running is_admin() on every read.
--
-- Ten tables carried an admin policy written `for all`, which includes SELECT, sitting beside
-- the policy that actually describes who may read. Postgres evaluates every permissive policy
-- for the command, so each authenticated read was running `is_admin()` — a subquery against
-- profiles — in addition to the real rule, then discarding the answer because the read policy
-- had already allowed the row.
--
-- `for all` is the wrong tool here. What each of these means is "an admin may change this", and
-- changing is INSERT, UPDATE and DELETE. Reading is already covered by the dedicated SELECT
-- policy on every one of these tables, and in each case that policy either grants admins
-- explicitly (`or is_admin()`), is admin-only already (quiz_questions), or is open to everyone
-- anyway (streams, videos, live_quizzes) — so nothing an admin could see before disappears.
--
-- Splitting a `for all` policy into three preserves its semantics exactly: USING becomes the
-- UPDATE and DELETE qualifier, WITH CHECK becomes the INSERT and UPDATE check.
--
-- Verified after applying, in both directions: a non-admin still reads no questions, no draft
-- roadmaps, and cannot update a question, delete a video or rename a roadmap; an admin can
-- still read, insert, update and delete. The advisor's multiple-permissive-policy warnings went
-- from eleven to one, and the survivor is profiles UPDATE — two genuinely different rules, on a
-- command nobody runs in a loop.

drop policy if exists "Only admins can manage questions" on public.quiz_questions;
create policy "Only admins can insert questions" on public.quiz_questions
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update questions" on public.quiz_questions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete questions" on public.quiz_questions
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can manage roadmaps" on public.roadmaps;
create policy "Only admins can insert roadmaps" on public.roadmaps
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update roadmaps" on public.roadmaps
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete roadmaps" on public.roadmaps
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can manage nodes" on public.roadmap_nodes;
create policy "Only admins can insert nodes" on public.roadmap_nodes
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update nodes" on public.roadmap_nodes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete nodes" on public.roadmap_nodes
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can manage resources" on public.roadmap_resources;
create policy "Only admins can insert resources" on public.roadmap_resources
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update resources" on public.roadmap_resources
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete resources" on public.roadmap_resources
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can grant access" on public.roadmap_access;
create policy "Only admins can insert access" on public.roadmap_access
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update access" on public.roadmap_access
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete access" on public.roadmap_access
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can manage streams" on public.streams;
create policy "Only admins can insert streams" on public.streams
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update streams" on public.streams
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete streams" on public.streams
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins can manage videos" on public.videos;
create policy "Only admins can insert videos" on public.videos
  for insert to authenticated with check (public.is_admin());
create policy "Only admins can update videos" on public.videos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins can delete videos" on public.videos
  for delete to authenticated using (public.is_admin());

drop policy if exists "Only admins manage subscriptions" on public.subscriptions;
create policy "Only admins insert subscriptions" on public.subscriptions
  for insert to authenticated with check (public.is_admin());
create policy "Only admins update subscriptions" on public.subscriptions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Only admins delete subscriptions" on public.subscriptions
  for delete to authenticated using (public.is_admin());

drop policy if exists "Admins manage live rooms" on public.live_quizzes;
create policy "Admins insert live rooms" on public.live_quizzes
  for insert to authenticated with check (public.is_admin());
create policy "Admins update live rooms" on public.live_quizzes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete live rooms" on public.live_quizzes
  for delete to authenticated using (public.is_admin());

-- quiz_preferences is the odd one out: both policies were the same owner check, so the SELECT
-- half was pure duplication rather than an extra function call.
drop policy if exists "Users write their own preferences" on public.quiz_preferences;
create policy "Users insert their own preferences" on public.quiz_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update their own preferences" on public.quiz_preferences
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users delete their own preferences" on public.quiz_preferences
  for delete to authenticated using (user_id = (select auth.uid()));
