-- Read-only access for the new event_viewer role, and the two things the admin panel needs
-- in order to hand that role out: permission to write somebody else's role, and somewhere
-- to park a grant for a person who has never signed in.

-- Mirrors is_admin(): security invoker + stable so the planner can hoist it out of a
-- per-row policy check, and named for what it authorises rather than for the role, so a
-- second staff role later is one line here instead of an edit to every policy.
create or replace function public.can_read_participants()
returns boolean
language sql
security invoker
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('admin', 'event_viewer')
  );
$$;

-- The participant list, their phone/college and the note they wrote at registration.
-- Still nothing for an ordinary user beyond their own row.
drop policy "Users can view their own registrations" on public.event_registrations;

create policy "Users see their own registrations, staff see all"
  on public.event_registrations for select
  to authenticated
  using (user_id = (select auth.uid()) or public.can_read_participants());

-- A hidden review is hidden from the public, not from the desk: someone reading feedback
-- for an event needs to see what a moderator took down, or the list silently lies.
drop policy "Visible feedback is readable by everyone" on public.event_feedback;

create policy "Visible feedback is readable by everyone"
  on public.event_feedback for select
  to authenticated, anon
  using (not is_hidden or user_id = (select auth.uid()) or public.can_read_participants());

-- Write access stays exactly as it was. event_viewer holds no INSERT, UPDATE or DELETE
-- policy on either table, so the read-only promise is enforced by the database and not by
-- the absence of buttons in the UI.


-- Until now the only UPDATE policy on profiles was "your own row", so an admin changing
-- somebody's role was a silent no-op under RLS. prevent_role_change() already decides
-- whether the change is allowed; this only lets the statement reach it.
create policy "Admins can update any profile"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- Sign-in is Google OAuth only, so an admin cannot create an account for somebody — the
-- person has to sign in themselves before a profile row exists to grant a role on. An
-- invitation is that grant, written ahead of time and applied on first sign-in.
create table public.role_invitations (
  -- Lowercased on write: Google hands back the address in whatever case the user typed,
  -- and an invitation that misses on case is an invitation that silently never lands.
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  role public.user_role not null,
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.role_invitations enable row level security;

-- Not readable by the invitee: the list is a roster of who is being given elevated access.
create policy "Only admins can manage invitations"
  on public.role_invitations for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Claiming an invitation. Split out from the sign-up trigger because an invitation also
-- has to reach somebody who already has an account: an admin inviting a colleague should
-- not have to know whether that colleague has ever signed in.
create or replace function public.claim_role_invitation(p_user_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role public.user_role;
begin
  delete from public.role_invitations
    where email = lower(p_email)
    returning role into v_role;

  if v_role is not null then
    update public.profiles set role = v_role where id = p_user_id;
  end if;
end;
$function$;

revoke all on function public.claim_role_invitation(uuid, text) from public, anon, authenticated;

-- Same function as before, plus the claim. The profile row has to exist before the claim
-- can update it, hence the order.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'display_name',
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name'
    ),
    new.raw_user_meta_data->>'avatar_url'
  );

  perform public.claim_role_invitation(new.id, new.email);
  return new;
end;
$$;

-- Kept in step with the original grants: this function is only ever the trigger's to run.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- The other half of the same idea: an invitation written for somebody who already has an
-- account lands on their next sign-in. Supabase touches last_sign_in_at every time, which
-- is the only reliable "this person is here now" signal available inside the database —
-- sign-in goes straight from Google to Supabase, with no application code to hang this off.
create or replace function public.handle_user_login()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- Cheap guard before the delete: this fires on every sign-in, and the overwhelmingly
  -- common case is that no invitation exists at all.
  if exists (select 1 from public.role_invitations where email = lower(new.email)) then
    perform public.claim_role_invitation(new.id, new.email);
  end if;
  return new;
end;
$function$;

create trigger on_auth_user_login
  after update on auth.users
  for each row
  when (new.last_sign_in_at is distinct from old.last_sign_in_at)
  execute function public.handle_user_login();

revoke all on function public.handle_user_login() from public, anon, authenticated;


-- The team page needs to put a name and an address next to a role, and profiles carries
-- neither an address nor any way to reach one: emails live in auth.users, and the profiles
-- SELECT policy is `using (true)`, so an email column there would publish every user's
-- address to anybody who asked. A definer function that checks is_admin() first hands the
-- roster to the one caller entitled to it.
create or replace function public.admin_list_members(p_query text default null)
returns table (
  id uuid,
  email text,
  role public.user_role,
  display_name text,
  avatar_url text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  return query
    select p.id, u.email::text, p.role, p.display_name, p.avatar_url, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p_query is null
       or p.display_name ilike '%' || p_query || '%'
       or u.email ilike '%' || p_query || '%'
    -- Staff first, so the people this page exists for are not buried under the sign-ups.
    order by (p.role <> 'user') desc, p.created_at desc
    limit 100;
end;
$function$;

revoke all on function public.admin_list_members(text) from public, anon;
grant execute on function public.admin_list_members(text) to authenticated;

-- Granting by address, which is how an admin thinks about it: if that address already has
-- an account the role is set now, otherwise it is parked as an invitation and claimed on
-- their next sign-in. The caller learns nothing about an address beyond the word it gets
-- back, and cannot reach either branch without being an admin.
create or replace function public.admin_grant_role_by_email(p_email text, p_role public.user_role)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text := lower(btrim(p_email));
  v_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  select id into v_user_id from auth.users where lower(email) = v_email;

  if v_user_id is not null then
    -- The last admin locking themselves out is not recoverable from inside the app.
    if v_user_id = (select auth.uid()) and p_role <> 'admin' then
      raise exception 'You cannot remove your own admin role';
    end if;

    update public.profiles set role = p_role where id = v_user_id;
    delete from public.role_invitations where email = v_email;
    return 'granted';
  end if;

  insert into public.role_invitations (email, role, invited_by)
  values (v_email, p_role, (select auth.uid()))
  on conflict (email) do update set role = excluded.role, invited_by = excluded.invited_by;
  return 'invited';
end;
$function$;

revoke all on function public.admin_grant_role_by_email(text, public.user_role) from public, anon;
grant execute on function public.admin_grant_role_by_email(text, public.user_role) to authenticated;
