-- Bewerber-Cockpit (Demo): live updates for the dashboard
--
-- The dashboard and the live demo page listen for new and changed applications,
-- so a fresh application slides into the list and the score ring appears the
-- moment n8n writes the result.
--
-- What this does NOT change:
--   * Row Level Security stays the only gate. Realtime checks the SELECT policy
--     of the subscriber for every INSERT and UPDATE, so a facility only hears
--     about its own applications. anon has no SELECT privilege and hears nothing.
--   * The browser treats an event purely as a signal to refetch through the
--     Data API. No row content is read from the event itself.
--
-- DELETE events are switched off for the whole publication: Postgres cannot
-- check a policy for a row that no longer exists, so Realtime would send the
-- primary key of a deleted application to every signed-in subscriber. Nothing
-- in the app needs them (the tab that deletes refreshes itself).
alter publication supabase_realtime set (publish = 'insert, update');

alter publication supabase_realtime add table public.applications;
