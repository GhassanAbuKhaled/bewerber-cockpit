-- Bewerber-Cockpit (Demo): data model
--
-- Tenancy model: every row that holds applicant data carries a client_id.
-- Composite foreign keys (id, client_id) make it impossible for a row to
-- point at a parent that belongs to another client.

create schema if not exists private;

-- Keeps updated_at current without trusting the caller.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- clients: the hospitals and care homes we recruit for (= tenants)
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  type text not null check (type in ('krankenhaus', 'pflegeheim', 'ambulante_pflege')),
  city text not null check (char_length(city) between 1 and 80),
  -- Where n8n sends "new application" mails. Readable by service_role only.
  notification_email text check (char_length(notification_email) <= 254),
  created_at timestamptz not null default now()
);

comment on table public.clients is 'Einrichtungen (Mandanten): Krankenhäuser und Pflegeheime.';

-- ---------------------------------------------------------------------------
-- profiles: maps an auth user to exactly one client
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  role text not null default 'kunde' check (role in ('kunde', 'agentur')),
  full_name text not null check (char_length(full_name) between 1 and 120),
  created_at timestamptz not null default now(),
  -- A client user always belongs to a client; only agency staff may have none.
  constraint profiles_kunde_needs_client check (role = 'agentur' or client_id is not null)
);

create index profiles_client_id_idx on public.profiles (client_id);

comment on table public.profiles is 'Zuordnung Benutzer → Einrichtung. Grundlage der Mandantentrennung (RLS).';

-- ---------------------------------------------------------------------------
-- jobs
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  job_group text not null
    check (job_group in ('pflegefachkraft', 'pflegehilfskraft', 'betreuungskraft', 'mfa', 'sonstige')),
  city text not null check (char_length(city) between 1 and 80),
  -- Public teaser text shown on the application page.
  description text not null check (char_length(description) <= 600),
  -- Professional criteria the AI scores against. Never shown publicly.
  requirements text not null check (char_length(requirements) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, client_id)
);

create index jobs_client_id_idx on public.jobs (client_id);

comment on column public.jobs.requirements is 'Fachliche Kriterien für das KI-Scoring (AGG: nur berufsbezogene Merkmale).';

-- ---------------------------------------------------------------------------
-- applications: the short application, plus the AI scoring result
-- ---------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null,
  job_id uuid not null,

  -- Applicant data (data minimisation: only what the short form asks for)
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name text not null check (char_length(last_name) between 1 and 80),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'), -- E.164
  email text not null check (char_length(email) between 3 and 254),
  job_group text not null
    check (job_group in ('pflegefachkraft', 'pflegehilfskraft', 'betreuungskraft', 'mfa', 'sonstige')),
  experience_years smallint not null check (experience_years between 0 and 60),
  has_nursing_exam boolean not null,
  employment_type text not null check (employment_type in ('vollzeit', 'teilzeit')),
  has_drivers_license boolean not null,
  earliest_start date not null,
  message text check (char_length(message) <= 600),

  -- GDPR consent (Art. 7 DSGVO: we must be able to prove it)
  consent_given_at timestamptz not null,
  consent_version text not null check (char_length(consent_version) between 1 and 20),

  -- Workflow
  status text not null default 'neu'
    check (status in ('neu', 'kontaktiert', 'gespraech', 'eingestellt', 'abgesagt')),

  -- AI scoring, written by the n8n workflow
  scoring_status text not null default 'pending'
    check (scoring_status in ('pending', 'done', 'failed')),
  score smallint check (score between 0 and 100),
  ai_summary text check (char_length(ai_summary) <= 1000),
  ai_strengths text[] not null default '{}',
  ai_open_questions text[] not null default '{}',
  ai_recommendation text check (ai_recommendation in ('einladen', 'pruefen', 'absagen')),
  scored_at timestamptz,
  scored_by text check (char_length(scored_by) <= 40),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (id, client_id),
  foreign key (job_id, client_id) references public.jobs (id, client_id) on delete cascade,
  -- A finished scoring always has a score and a timestamp.
  constraint applications_done_has_score
    check (scoring_status <> 'done' or (score is not null and scored_at is not null))
);

-- Dashboard list: "my client's applications, newest first"
create index applications_client_created_idx on public.applications (client_id, created_at desc);
-- Foreign key index (joins and cascades)
create index applications_job_idx on public.applications (job_id, client_id);
-- Retention job scans by age
create index applications_created_at_idx on public.applications (created_at);

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function private.set_updated_at();

comment on table public.applications is 'Kurzbewerbungen inkl. KI-Bewertung. Wird nach 6 Monaten automatisch gelöscht.';

-- ---------------------------------------------------------------------------
-- messages: contact log (who contacted the applicant, when, how)
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  client_id uuid not null,
  channel text not null check (channel in ('whatsapp', 'telefon', 'email')),
  direction text not null default 'ausgehend' check (direction in ('ausgehend', 'eingehend')),
  body text not null check (char_length(body) between 1 and 2000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Deleting an applicant removes the whole contact log (GDPR erasure).
  foreign key (application_id, client_id)
    references public.applications (id, client_id) on delete cascade
);

create index messages_application_idx on public.messages (application_id, client_id, created_at desc);
create index messages_created_by_idx on public.messages (created_by);

comment on table public.messages is 'Kontaktprotokoll je Bewerbung (z. B. WhatsApp-Erstkontakt).';

-- ---------------------------------------------------------------------------
-- leads: employers with open nursing positions (company data only, no persons)
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  employer_name text not null check (char_length(employer_name) between 1 and 200),
  city text not null default '' check (char_length(city) <= 80),
  category text not null default 'sonstige'
    check (category in ('krankenhaus', 'pflegeheim', 'ambulante_pflege', 'sonstige')),
  open_positions integer not null check (open_positions >= 0),
  need_score smallint check (need_score between 0 and 100),
  reasoning text check (char_length(reasoning) <= 600),
  source text not null check (char_length(source) between 1 and 200),
  region text check (char_length(region) <= 80),
  -- One row per employer and city, however often the workflow runs.
  dedupe_key text generated always as (lower(btrim(employer_name)) || '|' || lower(btrim(city))) stored,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint leads_dedupe_key_unique unique (dedupe_key)
);

comment on table public.leads is 'Arbeitgeber mit offenen Pflegestellen. Nur Firmendaten, keine Personen (UWG/DSGVO).';

-- ---------------------------------------------------------------------------
-- rate_limit_events: short-lived counters for everything that costs money or
-- can be abused (public form, "Erneut bewerten"). Purged after 24 hours.
-- ---------------------------------------------------------------------------
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  -- Who is being counted, e.g. "submit:<salted IP hash>" or "rescore:<user id>".
  -- Never a raw IP address.
  bucket text not null check (char_length(bucket) between 16 and 128),
  created_at timestamptz not null default now()
);

create index rate_limit_events_bucket_created_idx on public.rate_limit_events (bucket, created_at desc);
create index rate_limit_events_created_at_idx on public.rate_limit_events (created_at);

comment on table public.rate_limit_events is 'Rate-Limit-Zähler (Kurzbewerbung, Neubewertung). Nur service_role.';
