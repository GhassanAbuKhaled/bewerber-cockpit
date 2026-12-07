-- Bewerber-Cockpit (Demo): seed data
--
-- Everything in here is fictional. Phone numbers come from the ranges the
-- Bundesnetzagentur reserves for film and TV ("Drama numbers"), e-mail
-- addresses use the reserved domain example.com.
--
-- The script is re-runnable: it removes the demo tenants first, so it also
-- works as "reset the public demo".

-- ---------------------------------------------------------------------------
-- Reset
-- ---------------------------------------------------------------------------
delete from auth.users
where id in (
  'd1000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001'
);

-- Example leads only. Leads written by a real source are kept.
delete from public.leads
where source = 'Beispiel-CSV (erfundene Daten)';

-- Cascades to jobs, applications, messages and profiles.
delete from public.clients
where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

-- ---------------------------------------------------------------------------
-- Clients (tenants)
-- ---------------------------------------------------------------------------
insert into public.clients (id, name, type, city, notification_email) values
  ('11111111-1111-4111-8111-111111111111', 'Klinikum Möwenstein', 'krankenhaus', 'Hamburg', 'personal.klinikum@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'Seniorenzentrum Birkengrund', 'pflegeheim', 'Lübeck', 'personal.birkengrund@example.com');

-- ---------------------------------------------------------------------------
-- Demo logins (one per client, plus one for the agency: sees only "Leads")
--   demo.klinik@example.com      / Demo-Klinik-2026
--   demo.pflegeheim@example.com  / Demo-Pflege-2026
--   demo.agentur@example.com     / Demo-Agentur-2026
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  (
    '00000000-0000-0000-0000-000000000000', 'd1000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'demo.klinik@example.com',
    extensions.crypt('Demo-Klinik-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000', 'd2000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'demo.pflegeheim@example.com',
    extensions.crypt('Demo-Pflege-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000', 'd3000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'demo.agentur@example.com',
    extensions.crypt('Demo-Agentur-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
  now(), now(), now()
from auth.users as u
where u.id in (
  'd1000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001'
);

insert into public.profiles (id, client_id, role, full_name) values
  ('d1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'kunde', 'Demo Klinikum'),
  ('d2000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'kunde', 'Demo Seniorenzentrum'),
  -- Agency staff: no client, sees no applicant data, only the leads.
  ('d3000000-0000-4000-8000-000000000001', null, 'agentur', 'Demo Agentur');

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------
insert into public.jobs (id, client_id, title, job_group, city, description, requirements) values
  (
    'a1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
    'Pflegefachkraft (m/w/d) Intensivstation', 'pflegefachkraft', 'Hamburg',
    'Interdisziplinäre Intensivstation mit 16 Betten. Verlässlicher Dienstplan, strukturierte Einarbeitung, Voll- oder Teilzeit.',
    'Abgeschlossene Ausbildung als Pflegefachkraft (Examen) ist zwingend. Erfahrung in der Intensivpflege oder Anästhesie erwünscht, ideal ab 2 Jahren. Fachweiterbildung Intensivpflege/Anästhesie ist ein Plus. Bereitschaft zum Schichtdienst inklusive Nacht und Wochenende. Vollzeit bevorzugt, Teilzeit ab 50 % möglich. Führerschein nicht erforderlich.'
  ),
  (
    'a1000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
    'Pflegehelfer:in (m/w/d) Innere Medizin', 'pflegehilfskraft', 'Hamburg',
    'Unterstützung des Pflegeteams auf der Station für Innere Medizin. Quereinstieg möglich, Voll- oder Teilzeit.',
    'Examen nicht erforderlich. Erfahrung in der Grundpflege erwünscht; Pflegebasiskurs oder einjährige Pflegehelfer-Ausbildung von Vorteil. Quereinstieg mit Bereitschaft zur Qualifizierung möglich. Schichtdienst. Voll- und Teilzeit möglich. Führerschein nicht erforderlich.'
  ),
  (
    'a2000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
    'Pflegefachkraft (m/w/d) Altenpflege', 'pflegefachkraft', 'Lübeck',
    'Stationäre Langzeitpflege in einem Haus mit 84 Plätzen. Feste Wohnbereiche, kleine Teams, Voll- oder Teilzeit.',
    'Examen als Pflegefachkraft (Altenpflege oder Gesundheits- und Krankenpflege) ist zwingend. Erfahrung in der stationären Langzeitpflege erwünscht. Führerschein Klasse B von Vorteil (gelegentliche Begleitfahrten). Voll- und Teilzeit möglich. Kurzfristiger Start von Vorteil.'
  );

-- ---------------------------------------------------------------------------
-- Applications (15). created_at is relative to now(), so the demo always
-- looks current. scored_by = 'seed' marks pre-filled scores; real runs of the
-- n8n workflow write scored_by = 'n8n'.
-- ---------------------------------------------------------------------------
insert into public.applications (
  id, client_id, job_id, first_name, last_name, phone, email, job_group,
  experience_years, has_nursing_exam, employment_type, has_drivers_license,
  earliest_start, message, consent_given_at, consent_version, status,
  scoring_status, score, ai_summary, ai_strengths, ai_open_questions,
  ai_recommendation, scored_at, scored_by, created_at
) values
  -- Klinikum Möwenstein · Intensivstation
  (
    'b0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Anna', 'Becker', '+4917139200011', 'anna.becker@example.com', 'pflegefachkraft',
    8, true, 'vollzeit', true, current_date + 30,
    'Fachweiterbildung Intensivpflege und Anästhesie, aktuell auf einer interdisziplinären Intensivstation.',
    now() - interval '12 days', '2026-12', 'gespraech',
    'done', 92,
    'Examinierte Pflegefachkraft mit 8 Jahren Erfahrung und abgeschlossener Fachweiterbildung Intensivpflege und Anästhesie. Das Profil deckt alle zwingenden und erwünschten Kriterien der Stelle ab.',
    array['Examen vorhanden', 'Fachweiterbildung Intensivpflege/Anästhesie', '8 Jahre Berufserfahrung', 'Vollzeit möglich'],
    array['Bereitschaft zu Nacht- und Wochenenddiensten bestätigen'],
    'einladen', now() - interval '12 days' + interval '41 seconds', 'seed', now() - interval '12 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Mehmet', 'Yıldız', '+4917139200012', 'mehmet.yildiz@example.com', 'pflegefachkraft',
    3, true, 'vollzeit', false, current_date + 45,
    'Seit drei Jahren auf einer IMC-Station, möchte in die Intensivpflege wechseln.',
    now() - interval '9 days', '2026-12', 'kontaktiert',
    'done', 81,
    'Examinierte Pflegefachkraft mit 3 Jahren Erfahrung auf einer IMC-Station. Erfüllt die zwingenden Kriterien; direkte Intensiverfahrung fehlt noch, die IMC-Erfahrung ist aber gut anschlussfähig.',
    array['Examen vorhanden', '3 Jahre Erfahrung auf IMC-Station', 'Vollzeit möglich'],
    array['Umfang der Erfahrung mit Beatmungspatient:innen', 'Interesse an der Fachweiterbildung Intensivpflege'],
    'einladen', now() - interval '9 days' + interval '38 seconds', 'seed', now() - interval '9 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Sofia', 'Russo', '+4917139200013', 'sofia.russo@example.com', 'pflegefachkraft',
    1, true, 'teilzeit', true, current_date + 14,
    'Examen im letzten Jahr, seitdem auf einer chirurgischen Normalstation.',
    now() - interval '6 days', '2026-12', 'neu',
    'done', 68,
    'Examinierte Pflegefachkraft mit einem Jahr Berufserfahrung auf einer chirurgischen Normalstation. Die zwingenden Kriterien sind erfüllt, Intensiverfahrung liegt noch nicht vor und Teilzeit ist nur ab 50 % möglich.',
    array['Examen vorhanden', 'Kurzfristig verfügbar'],
    array['Gewünschter Stellenumfang in Prozent', 'Bereitschaft zu einer längeren Einarbeitung auf der Intensivstation'],
    'pruefen', now() - interval '6 days' + interval '44 seconds', 'seed', now() - interval '6 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Jonas', 'Petersen', '+4917139200014', 'jonas.petersen@example.com', 'pflegehilfskraft',
    2, false, 'vollzeit', true, current_date + 7,
    null,
    now() - interval '15 days', '2026-12', 'abgesagt',
    'done', 24,
    'Pflegehilfskraft mit 2 Jahren Erfahrung, ohne Examen. Das zwingende Kriterium der abgeschlossenen Ausbildung als Pflegefachkraft ist für diese Stelle nicht erfüllt.',
    array['2 Jahre Erfahrung in der Pflege', 'Sofort verfügbar'],
    array['Interesse an der Stelle als Pflegehelfer:in in der Inneren Medizin'],
    'absagen', now() - interval '15 days' + interval '36 seconds', 'seed', now() - interval '15 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Olena', 'Kovalenko', '+4917139200015', 'olena.kovalenko@example.com', 'pflegefachkraft',
    12, true, 'vollzeit', true, current_date + 60,
    'Zwölf Jahre Intensivpflege, Berufsanerkennung in Deutschland seit 2024 abgeschlossen.',
    now() - interval '2 days', '2026-12', 'neu',
    'done', 88,
    'Examinierte Pflegefachkraft mit 12 Jahren Erfahrung in der Intensivpflege und abgeschlossener Berufsanerkennung. Erfüllt die zwingenden Kriterien und bringt sehr viel einschlägige Erfahrung mit.',
    array['Examen mit abgeschlossener Anerkennung', '12 Jahre Intensiverfahrung', 'Vollzeit möglich'],
    array['Frühester Start erst in rund zwei Monaten', 'Erfahrung mit den hier eingesetzten Dokumentationssystemen'],
    'einladen', now() - interval '2 days' + interval '47 seconds', 'seed', now() - interval '2 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
    'Lukas', 'Hoffmann', '+4917139200016', 'lukas.hoffmann@example.com', 'pflegefachkraft',
    5, true, 'vollzeit', true, current_date + 21,
    'Fünf Jahre Anästhesiepflege im OP-Bereich.',
    now() - interval '25 minutes', '2026-12', 'neu',
    'pending', null, null, '{}', '{}', null, null, null, now() - interval '25 minutes'
  ),

  -- Klinikum Möwenstein · Pflegehelfer:in Innere Medizin
  (
    'b0000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002',
    'Fatima', 'El Amrani', '+4917139200017', 'fatima.elamrani@example.com', 'pflegehilfskraft',
    4, false, 'teilzeit', false, current_date + 14,
    'Einjährige Ausbildung zur Pflegehelferin, vier Jahre auf einer internistischen Station.',
    now() - interval '8 days', '2026-12', 'kontaktiert',
    'done', 84,
    'Pflegehelferin mit einjähriger Ausbildung und 4 Jahren Erfahrung auf einer internistischen Station. Das Profil passt fachlich sehr gut zur Stelle.',
    array['Einjährige Pflegehelfer-Ausbildung', '4 Jahre Erfahrung in der Inneren Medizin', 'Kurzfristig verfügbar'],
    array['Gewünschter Stundenumfang in Teilzeit', 'Bereitschaft zum Schichtdienst'],
    'einladen', now() - interval '8 days' + interval '35 seconds', 'seed', now() - interval '8 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002',
    'Tim', 'Schneider', '+4917139200018', 'tim.schneider@example.com', 'sonstige',
    0, false, 'vollzeit', true, current_date + 7,
    'Quereinsteiger aus dem Rettungsdienst (Rettungssanitäter), möchte in die Pflege wechseln.',
    now() - interval '4 days', '2026-12', 'neu',
    'done', 55,
    'Quereinsteiger ohne Pflegeerfahrung, mit medizinischer Vorerfahrung als Rettungssanitäter. Ein Quereinstieg ist für die Stelle möglich, die Grundpflege-Erfahrung fehlt jedoch.',
    array['Medizinische Vorerfahrung im Rettungsdienst', 'Vollzeit und sofort verfügbar'],
    array['Bereitschaft zum Pflegebasiskurs', 'Vorstellungen zum Schichtdienst'],
    'pruefen', now() - interval '4 days' + interval '39 seconds', 'seed', now() - interval '4 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002',
    'Maria', 'Nowak', '+4917139200019', 'maria.nowak@example.com', 'pflegehilfskraft',
    6, false, 'vollzeit', true, current_date + 30,
    'Sechs Jahre Erfahrung in der Grundpflege, Pflegebasiskurs vorhanden.',
    now() - interval '20 days', '2026-12', 'eingestellt',
    'done', 87,
    'Pflegehilfskraft mit 6 Jahren Erfahrung in der Grundpflege und absolviertem Pflegebasiskurs. Erfüllt alle erwünschten Kriterien der Stelle.',
    array['6 Jahre Erfahrung in der Grundpflege', 'Pflegebasiskurs', 'Vollzeit möglich'],
    array['Erfahrung speziell in der Inneren Medizin'],
    'einladen', now() - interval '20 days' + interval '42 seconds', 'seed', now() - interval '20 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002',
    'Daniel', 'Krüger', '+4917139200020', 'daniel.krueger@example.com', 'betreuungskraft',
    1, false, 'teilzeit', false, current_date + 10,
    'Betreuungskraft nach § 43b, möchte mehr in die Pflege.',
    now() - interval '1 day', '2026-12', 'neu',
    'failed', null, null, '{}', '{}', null, null, null, now() - interval '1 day'
  ),

  -- Seniorenzentrum Birkengrund · Altenpflege
  (
    'b0000000-0000-4000-8000-000000000011', '22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001',
    'Petra', 'Lange', '+4917604069011', 'petra.lange@example.com', 'pflegefachkraft',
    15, true, 'teilzeit', true, current_date + 30,
    'Examinierte Altenpflegerin, zuletzt stellvertretende Wohnbereichsleitung.',
    now() - interval '11 days', '2026-12', 'gespraech',
    'done', 90,
    'Examinierte Altenpflegerin mit 15 Jahren Erfahrung in der stationären Langzeitpflege, zuletzt als stellvertretende Wohnbereichsleitung. Erfüllt alle zwingenden und erwünschten Kriterien.',
    array['Examen vorhanden', '15 Jahre Langzeitpflege', 'Leitungserfahrung', 'Führerschein vorhanden'],
    array['Gewünschter Stundenumfang in Teilzeit'],
    'einladen', now() - interval '11 days' + interval '40 seconds', 'seed', now() - interval '11 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000012', '22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001',
    'Ahmad', 'Rahimi', '+4917604069012', 'ahmad.rahimi@example.com', 'pflegefachkraft',
    2, true, 'vollzeit', false, current_date + 14,
    'Generalistische Ausbildung abgeschlossen, zwei Jahre im Krankenhaus.',
    now() - interval '3 days', '2026-12', 'neu',
    'done', 76,
    'Examinierte Pflegefachkraft mit generalistischer Ausbildung und 2 Jahren Erfahrung im Krankenhaus. Die zwingenden Kriterien sind erfüllt, Erfahrung in der Langzeitpflege und ein Führerschein fehlen.',
    array['Examen vorhanden', 'Vollzeit möglich', 'Kurzfristig verfügbar'],
    array['Motivation für den Wechsel in die Langzeitpflege', 'Begleitfahrten ohne Führerschein nicht möglich'],
    'einladen', now() - interval '3 days' + interval '37 seconds', 'seed', now() - interval '3 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000013', '22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001',
    'Julia', 'Wagner', '+4917604069013', 'julia.wagner@example.com', 'pflegefachkraft',
    0, false, 'vollzeit', true, current_date + 90,
    'Im dritten Ausbildungsjahr zur Pflegefachfrau, Examen voraussichtlich in drei Monaten.',
    now() - interval '5 days', '2026-12', 'neu',
    'done', 62,
    'Auszubildende zur Pflegefachfrau im dritten Jahr, das Examen steht in etwa drei Monaten an. Das zwingende Kriterium ist heute noch nicht erfüllt, wird es zum genannten Starttermin aber voraussichtlich sein.',
    array['Examen in Kürze', 'Vollzeit möglich', 'Führerschein vorhanden'],
    array['Genauer Prüfungstermin', 'Praxiseinsätze in der stationären Langzeitpflege'],
    'pruefen', now() - interval '5 days' + interval '43 seconds', 'seed', now() - interval '5 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000014', '22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001',
    'Thi Lan', 'Nguyen', '+4917604069014', 'thilan.nguyen@example.com', 'pflegefachkraft',
    7, true, 'vollzeit', true, current_date + 7,
    'Sieben Jahre in der stationären Altenpflege, Zusatzqualifikation Praxisanleitung.',
    now() - interval '7 days', '2026-12', 'kontaktiert',
    'done', 89,
    'Examinierte Pflegefachkraft mit 7 Jahren Erfahrung in der stationären Altenpflege und Zusatzqualifikation als Praxisanleiterin. Erfüllt alle Kriterien und ist kurzfristig verfügbar.',
    array['Examen vorhanden', '7 Jahre Langzeitpflege', 'Praxisanleitung', 'Sofort verfügbar'],
    array['Gehaltsvorstellung'],
    'einladen', now() - interval '7 days' + interval '39 seconds', 'seed', now() - interval '7 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000015', '22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001',
    'Stefan', 'Meier', '+4917604069015', 'stefan.meier@example.com', 'mfa',
    4, false, 'teilzeit', true, current_date + 14,
    null,
    now() - interval '1 day', '2026-12', 'neu',
    'done', 30,
    'Medizinischer Fachangestellter mit 4 Jahren Berufserfahrung in einer Arztpraxis. Das zwingend geforderte Pflegeexamen liegt nicht vor.',
    array['4 Jahre Erfahrung im medizinischen Umfeld', 'Führerschein vorhanden'],
    array['Interesse an einer Tätigkeit ohne Examen, falls verfügbar'],
    'absagen', now() - interval '1 day' + interval '36 seconds', 'seed', now() - interval '1 day'
  );

-- ---------------------------------------------------------------------------
-- Contact log for the applicants that are already past "neu"
-- ---------------------------------------------------------------------------
insert into public.messages (application_id, client_id, channel, body, created_by, created_at) values
  (
    'b0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'whatsapp',
    E'Hallo Anna, vielen Dank für Ihre Bewerbung als Pflegefachkraft (m/w/d) Intensivstation. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nKlinikum Möwenstein',
    'd1000000-0000-4000-8000-000000000001', now() - interval '11 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'whatsapp',
    E'Hallo Mehmet, vielen Dank für Ihre Bewerbung als Pflegefachkraft (m/w/d) Intensivstation. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nKlinikum Möwenstein',
    'd1000000-0000-4000-8000-000000000001', now() - interval '8 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'whatsapp',
    E'Hallo Fatima, vielen Dank für Ihre Bewerbung als Pflegehelfer:in (m/w/d) Innere Medizin. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nKlinikum Möwenstein',
    'd1000000-0000-4000-8000-000000000001', now() - interval '7 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'whatsapp',
    E'Hallo Maria, vielen Dank für Ihre Bewerbung als Pflegehelfer:in (m/w/d) Innere Medizin. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nKlinikum Möwenstein',
    'd1000000-0000-4000-8000-000000000001', now() - interval '19 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000011', '22222222-2222-4222-8222-222222222222', 'whatsapp',
    E'Hallo Petra, vielen Dank für Ihre Bewerbung als Pflegefachkraft (m/w/d) Altenpflege. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nSeniorenzentrum Birkengrund',
    'd2000000-0000-4000-8000-000000000001', now() - interval '10 days'
  ),
  (
    'b0000000-0000-4000-8000-000000000014', '22222222-2222-4222-8222-222222222222', 'whatsapp',
    E'Hallo Thi Lan, vielen Dank für Ihre Bewerbung als Pflegefachkraft (m/w/d) Altenpflege. Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\nSeniorenzentrum Birkengrund',
    'd2000000-0000-4000-8000-000000000001', now() - interval '6 days'
  );

-- ---------------------------------------------------------------------------
-- Leads (bonus: Mini-Leadflow)
-- Company data only, all invented. The n8n workflow "Leadflow" reads
-- n8n/beispiel-stellenanzeigen.csv, updates these rows and adds the rest.
-- ---------------------------------------------------------------------------
insert into public.leads
  (employer_name, city, category, open_positions, need_score, reasoning, source, region, first_seen_at, last_seen_at)
values
  ('Elbmarsch Klinikum', 'Hamburg', 'krankenhaus', 5, 84,
   'Fünf offene Pflegestellen in mehreren Fachbereichen, darunter Intensivpflege: hoher und breiter Bedarf.',
   'Beispiel-CSV (erfundene Daten)', 'Hamburg', now() - interval '9 days', now() - interval '2 days'),
  ('Pflegezentrum Alsterblick', 'Hamburg', 'pflegeheim', 3, 66,
   'Drei offene Stellen für Fach- und Hilfskräfte: spürbarer Bedarf in der Langzeitpflege.',
   'Beispiel-CSV (erfundene Daten)', 'Hamburg', now() - interval '9 days', now() - interval '2 days'),
  ('Pflegedienst Hafenkante', 'Hamburg', 'ambulante_pflege', 2, 48,
   'Zwei offene Stellen im ambulanten Dienst: mittlerer Bedarf.',
   'Beispiel-CSV (erfundene Daten)', 'Hamburg', now() - interval '5 days', now() - interval '2 days'),
  ('Praxis am Stadtpark', 'Hamburg', 'sonstige', 1, 18,
   'Eine einzelne Stelle für eine Medizinische Fachangestellte: geringer Bedarf.',
   'Beispiel-CSV (erfundene Daten)', 'Hamburg', now() - interval '5 days', now() - interval '2 days');
