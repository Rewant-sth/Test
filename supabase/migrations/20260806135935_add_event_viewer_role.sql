-- First role between 'user' and 'admin': someone who staffs an event and needs the
-- participant list, their notes and their reviews, but must not be able to change an
-- event, a registration, or anybody's role.
--
-- Alone in its own migration on purpose. Postgres allows ALTER TYPE ... ADD VALUE inside a
-- transaction, but the new label cannot be *used* in that same transaction — and the
-- Supabase CLI runs each migration file in one. The policies that name 'event_viewer' are
-- in the migration that follows this one.
alter type public.user_role add value 'event_viewer';
