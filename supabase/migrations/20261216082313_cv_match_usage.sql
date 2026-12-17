-- ---------------------------------------------------------------------------
-- cv_match_usage: counters of the public CV check (Edge Function cv-match).
--
-- Only counts and times. Never a CV, a job ad, an answer or an IP address.
-- One row per Berlin calendar day and bucket:
--   total     all checks of the day (cap: 50)
--   warmup    GPU wake-ups of the day (cap: 50, at most one per 5 minutes)
--   ip:<hex>  checks of one visitor (cap: 5). <hex> is the salted HMAC-SHA-256
--             of the IP address (_shared/http.ts hashIp); the address itself is
--             never stored. These rows are deleted when their day is over.
-- The total and warmup rows are kept 90 days as a cost record.
-- Only service_role (the Edge Function) reads or writes this table.
-- ---------------------------------------------------------------------------
create table public.cv_match_usage (
  day date not null,
  bucket text not null check (bucket in ('total', 'warmup') or bucket ~ '^ip:[0-9a-f]{64}$'),
  count integer not null default 0 check (count >= 0),
  last_at timestamptz not null default now(),
  primary key (day, bucket)
);

comment on table public.cv_match_usage is
  'Zähler des CV-Checks (Edge Function cv-match): nur Anzahl und Zeit, nie Texte oder IP-Adressen. Nur service_role.';

-- Layer 1: no grants for the browser roles. Layer 2: RLS on, no policy.
-- service_role gets its grant explicitly: new tables are not always granted
-- to it by default (Data API setting), and the functions below run as the caller.
revoke all on public.cv_match_usage from anon, authenticated;
grant select, insert, update, delete on public.cv_match_usage to service_role;
alter table public.cv_match_usage enable row level security;

-- ---------------------------------------------------------------------------
-- cv_match_take: count one check, unless a limit is reached.
-- Returns 'ok', 'limit_ip' or 'limit_total'. Check and count happen under one
-- lock, so parallel requests cannot all slip past the limit together.
-- Also deletes the IP rows of past days and everything older than 90 days.
-- ---------------------------------------------------------------------------
create function public.cv_match_take(
  p_ip_bucket text,
  p_max_per_ip integer default 5,
  p_max_total integer default 50
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Europe/Berlin')::date;
  v_ip integer;
  v_total integer;
begin
  perform pg_advisory_xact_lock(hashtext('public.cv_match_usage'));

  delete from public.cv_match_usage as u
  where u.day < v_day and (u.bucket like 'ip:%' or u.day < v_day - 90);

  select u.count into v_ip
  from public.cv_match_usage as u
  where u.day = v_day and u.bucket = p_ip_bucket;

  select u.count into v_total
  from public.cv_match_usage as u
  where u.day = v_day and u.bucket = 'total';

  if coalesce(v_ip, 0) >= p_max_per_ip then
    return 'limit_ip';
  end if;
  if coalesce(v_total, 0) >= p_max_total then
    return 'limit_total';
  end if;

  insert into public.cv_match_usage as u (day, bucket, count)
  values (v_day, p_ip_bucket, 1), (v_day, 'total', 1)
  on conflict (day, bucket) do update set count = u.count + 1, last_at = now();

  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- cv_match_refund: give a check back when it failed on the server side
-- (model asleep, timeout, no valid answer). The user did not get an answer,
-- so it should not use up one of their checks.
-- ---------------------------------------------------------------------------
create function public.cv_match_refund(p_ip_bucket text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Europe/Berlin')::date;
begin
  perform pg_advisory_xact_lock(hashtext('public.cv_match_usage'));

  update public.cv_match_usage as u
  set count = u.count - 1
  where u.day = v_day and u.bucket in (p_ip_bucket, 'total') and u.count > 0;
end;
$$;

-- ---------------------------------------------------------------------------
-- cv_match_warmup_due: may the GPU be woken now? Counts the wake-up if so.
-- Returns 'ok', 'recent' (one in the last p_min_interval), 'limit_warmup'
-- (p_max_per_day reached) or 'limit_total' (no checks left today, so waking
-- the GPU would only cost money).
-- ---------------------------------------------------------------------------
create function public.cv_match_warmup_due(
  p_min_interval interval default interval '5 minutes',
  p_max_per_day integer default 50,
  p_max_total integer default 50
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Europe/Berlin')::date;
  v_warmups integer;
  v_total integer;
begin
  perform pg_advisory_xact_lock(hashtext('public.cv_match_usage'));

  -- Across days: a wake-up at 23:58 still counts at 00:01.
  if exists (
    select 1 from public.cv_match_usage as u
    where u.bucket = 'warmup' and u.last_at > now() - p_min_interval
  ) then
    return 'recent';
  end if;

  select u.count into v_warmups
  from public.cv_match_usage as u
  where u.day = v_day and u.bucket = 'warmup';

  select u.count into v_total
  from public.cv_match_usage as u
  where u.day = v_day and u.bucket = 'total';

  if coalesce(v_warmups, 0) >= p_max_per_day then
    return 'limit_warmup';
  end if;
  if coalesce(v_total, 0) >= p_max_total then
    return 'limit_total';
  end if;

  insert into public.cv_match_usage as u (day, bucket, count)
  values (v_day, 'warmup', 1)
  on conflict (day, bucket) do update set count = u.count + 1, last_at = now();

  return 'ok';
end;
$$;

-- Postgres grants EXECUTE to PUBLIC by default: take it back, only the Edge
-- Function (service_role) may call these.
revoke all on function public.cv_match_take(text, integer, integer) from public, anon, authenticated;
revoke all on function public.cv_match_refund(text) from public, anon, authenticated;
revoke all on function public.cv_match_warmup_due(interval, integer, integer) from public, anon, authenticated;
grant execute on function public.cv_match_take(text, integer, integer) to service_role;
grant execute on function public.cv_match_refund(text) to service_role;
grant execute on function public.cv_match_warmup_due(interval, integer, integer) to service_role;
