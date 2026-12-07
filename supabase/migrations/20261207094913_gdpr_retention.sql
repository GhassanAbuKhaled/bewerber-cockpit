-- Bewerber-Cockpit (Demo): GDPR retention (Art. 5 Abs. 1 lit. e DSGVO, Speicherbegrenzung)
--
-- Applications are deleted 6 months after they were received. The contact log
-- (messages) goes with them through the foreign key cascade. The 6 months cover
-- the period in which claims under the AGG can be raised (§ 15 Abs. 4 AGG,
-- § 61b ArbGG) plus a safety margin.

create function private.purge_expired_data(
  p_retention interval default interval '6 months'
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.applications
  where created_at < now() - p_retention;
  get diagnostics v_deleted = row_count;

  -- Rate limit counters are only needed for 24 hours.
  delete from public.rate_limit_events
  where created_at < now() - interval '24 hours';

  return v_deleted;
end;
$$;

revoke all on function private.purge_expired_data(interval) from public, anon, authenticated;

comment on function private.purge_expired_data(interval) is
  'Löscht Bewerbungen (inkl. Kontaktprotokoll) nach Ablauf der Aufbewahrungsfrist. Läuft täglich per pg_cron.';

-- Run it every night at 03:15 UTC.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'gdpr-retention-cleanup',
  '15 3 * * *',
  $$select private.purge_expired_data();$$
);
