-- Bewerber-Cockpit (Demo): access control
--
-- Two layers, both required:
--   1. GRANTs decide which role may touch which table and column at all.
--   2. Row Level Security decides which rows that role sees.
--
-- Roles:
--   anon           public visitor (short application page)
--   authenticated  logged-in dashboard user, bound to one client via profiles
--   service_role   Edge Functions and n8n; bypasses RLS, never used in the browser

-- ---------------------------------------------------------------------------
-- Helpers used inside policies.
-- They live in the non-exposed schema "private", so they are not reachable
-- through the Data API. SECURITY DEFINER lets them read profiles without
-- recursing into the profiles policy; they only ever look at auth.uid().
-- ---------------------------------------------------------------------------
create function private.current_client_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.client_id
  from public.profiles as p
  where p.id = (select auth.uid());
$$;

create function private.is_agency()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as p
    where p.id = (select auth.uid())
      and p.role = 'agentur'
  );
$$;

revoke all on function private.current_client_id() from public, anon;
revoke all on function private.is_agency() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.current_client_id() to authenticated;
grant execute on function private.is_agency() to authenticated;

-- ---------------------------------------------------------------------------
-- Layer 1: privileges. Start from zero, then grant the minimum.
-- ---------------------------------------------------------------------------
revoke all on table
  public.clients,
  public.profiles,
  public.jobs,
  public.applications,
  public.messages,
  public.leads,
  public.rate_limit_events
from anon, authenticated;

-- clients: name and city are public (they appear in job ads);
-- notification_email stays invisible to both browser roles.
grant select (id, name, type, city) on public.clients to anon, authenticated;

-- jobs: the public sees the ad, not the internal scoring criteria.
grant select (id, client_id, title, job_group, city, description, is_active, created_at)
  on public.jobs to anon;
grant select on public.jobs to authenticated;

grant select on public.profiles to authenticated;

-- applications: created only by the Edge Function (service_role).
-- Dashboard users may read, delete, and change the status column, nothing else.
grant select, delete on public.applications to authenticated;
grant update (status) on public.applications to authenticated;

grant select, insert on public.messages to authenticated;

grant select on public.leads to authenticated;

-- rate_limit_events: no grants. Only service_role reaches it.

-- ---------------------------------------------------------------------------
-- Layer 2: Row Level Security
-- ---------------------------------------------------------------------------
alter table public.clients enable row level security;
alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;
alter table public.rate_limit_events enable row level security;

-- clients
create policy clients_select_public_with_active_job on public.clients
  for select to anon
  using (
    exists (
      select 1 from public.jobs as j
      where j.client_id = clients.id and j.is_active
    )
  );

create policy clients_select_own on public.clients
  for select to authenticated
  using (id = (select private.current_client_id()));

-- profiles
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

-- jobs
create policy jobs_select_public_active on public.jobs
  for select to anon
  using (is_active);

create policy jobs_select_own_client on public.jobs
  for select to authenticated
  using (client_id = (select private.current_client_id()));

-- applications
create policy applications_select_own_client on public.applications
  for select to authenticated
  using (client_id = (select private.current_client_id()));

create policy applications_update_own_client on public.applications
  for update to authenticated
  using (client_id = (select private.current_client_id()))
  with check (client_id = (select private.current_client_id()));

create policy applications_delete_own_client on public.applications
  for delete to authenticated
  using (client_id = (select private.current_client_id()));

-- messages
create policy messages_select_own_client on public.messages
  for select to authenticated
  using (client_id = (select private.current_client_id()));

create policy messages_insert_own_client on public.messages
  for insert to authenticated
  with check (
    client_id = (select private.current_client_id())
    and created_by = (select auth.uid())
  );

-- leads: agency staff only. Client users never see the agency's sales pipeline.
create policy leads_select_agency on public.leads
  for select to authenticated
  using ((select private.is_agency()));

-- rate_limit_events: RLS on, no policy = closed to anon and authenticated.

-- ---------------------------------------------------------------------------
-- log_contact: record a contact attempt and move the application to
-- "kontaktiert" in one transaction. SECURITY INVOKER: all RLS rules above
-- apply, so a user can only log contacts for their own client's applicants.
-- ---------------------------------------------------------------------------
create function public.log_contact(
  p_application_id uuid,
  p_channel text,
  p_body text
)
returns public.messages
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_message public.messages;
begin
  select a.client_id into v_client_id
  from public.applications as a
  where a.id = p_application_id;

  if not found then
    raise exception 'Bewerbung nicht gefunden' using errcode = 'P0002';
  end if;

  insert into public.messages (application_id, client_id, channel, body)
  values (p_application_id, v_client_id, p_channel, p_body)
  returning * into v_message;

  -- Only move forward: a later stage (e.g. "gespraech") is never reset.
  update public.applications
  set status = 'kontaktiert'
  where id = p_application_id and status = 'neu';

  return v_message;
end;
$$;

revoke all on function public.log_contact(uuid, text, text) from public, anon;
grant execute on function public.log_contact(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- register_rate_limit_event: one rate limiter for the Edge Functions.
-- Returns false when the bucket is over its limit; otherwise records the
-- event and returns true. Two limits apply:
--   - per bucket (one visitor, one user) within a time window
--   - a global daily cap over ALL buckets, which bounds the AI cost of the
--     public demo even if someone gets around the per-bucket limit
-- ---------------------------------------------------------------------------
create function public.register_rate_limit_event(
  p_bucket text,
  p_max_per_bucket integer default 5,
  p_window interval default interval '10 minutes',
  p_max_global_per_day integer default 200
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_per_bucket integer;
  v_global integer;
begin
  -- Serialise check + insert. Without the lock, parallel requests could all
  -- read the same count and slip past the limit together. The lock is released
  -- automatically when this (very short) transaction ends.
  perform pg_advisory_xact_lock(hashtext('public.register_rate_limit_event'));

  select count(*) into v_per_bucket
  from public.rate_limit_events as e
  where e.bucket = p_bucket and e.created_at > now() - p_window;

  select count(*) into v_global
  from public.rate_limit_events as e
  where e.created_at > now() - interval '24 hours';

  if v_per_bucket >= p_max_per_bucket or v_global >= p_max_global_per_day then
    return false;
  end if;

  insert into public.rate_limit_events (bucket) values (p_bucket);
  return true;
end;
$$;

revoke all on function public.register_rate_limit_event(text, integer, interval, integer)
  from public, anon, authenticated;
grant execute on function public.register_rate_limit_event(text, integer, interval, integer)
  to service_role;
