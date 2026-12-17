# Bewerber-Cockpit (Demo)

Eine Demo für Recruiting im Gesundheitswesen: Pflegekräfte bewerben sich in
unter 60 Sekunden ohne Lebenslauf, eine KI sortiert die Bewerbungen vor, und
die Einrichtung meldet sich mit einem Klick per WhatsApp.

> **Demo mit erfundenen Daten.** Einrichtungen, Stellen und Bewerbungen sind
> frei erfunden. Bitte keine echten Daten eingeben.

- Startseite mit Anmeldung: <https://ghassanabukhaled.github.io/bewerber-cockpit/>
- Live-Demo: <https://ghassanabukhaled.github.io/bewerber-cockpit/#/live>
- Demo-Login Krankenhaus: `demo.klinik@example.com` / `Demo-Klinik-2026`
- Demo-Login Pflegeheim: `demo.pflegeheim@example.com` / `Demo-Pflege-2026`
- Demo-Login Agentur (Leads und Onboarding): `demo.agentur@example.com` / `Demo-Agentur-2026`

![Live-Demo: links die Kurzbewerbung im Handy, rechts das Cockpit der Klinik mit der neuen Bewerbung](docs/screenshots/live-demo.png)

| Pipeline mit Drag-and-drop | Bewerbung im Detail |
| --- | --- |
| ![Pipeline-Board mit den Spalten Neu, Kontaktiert, Gespräch, Eingestellt und Abgesagt](docs/screenshots/pipeline.png) | ![Seitenleiste einer Bewerbung mit KI-Zusammenfassung, Stärken, offenen Fragen und WhatsApp-Button](docs/screenshots/bewerbung-detail.png) |

## Inhalt

1. [Das Problem](#das-problem)
2. [Die Lösung](#die-lösung)
3. [Design](#design)
4. [Architektur](#architektur)
5. [Setup](#setup)
6. [Sicherheit und DSGVO](#sicherheit-und-dsgvo)
7. [Tests und Qualität](#tests-und-qualität)
8. [WhatsApp: Stufe 1 und Stufe 2](#whatsapp-stufe-1-und-stufe-2)
9. [Bonus: Mini-Leadflow](#bonus-mini-leadflow)
10. [Prototyp: Kundendaten auslesen](#prototyp-kundendaten-auslesen)
11. [Prototyp: Landingpage, Creatives und Freigabe](#prototyp-landingpage-creatives-und-freigabe)
12. [Nächste Schritte](#nächste-schritte)
13. [Skript für das Demo-Video (2 Minuten)](#skript-für-das-demo-video-2-minuten)

## Das Problem

Pflegekräfte sind gefragt und haben wenig Zeit. Zwei Dinge kosten Kliniken und
Pflegeheime heute Bewerbungen:

- **Die Bewerbung ist zu aufwendig.** Wer am Handy erst einen Lebenslauf
  hochladen muss, bricht ab.
- **Die Antwort kommt zu spät.** Bewerbungen liegen tagelang im Postfach. Bis
  sich jemand meldet, hat die Pflegekraft woanders zugesagt.

## Die Lösung

| Schritt | Was passiert |
| --- | --- |
| 1. Kurzbewerbung | Öffentliche Seite je Stelle, am Handy in drei kurzen Schritten und unter 60 Sekunden ausgefüllt, ohne Lebenslauf. Mit DSGVO-Einwilligung. |
| 2. KI-Bewertung | n8n lässt jede Bewerbung von Claude bewerten: Score 0–100, zwei Sätze Zusammenfassung, Stärken, offene Fragen, Empfehlung. Nur nach fachlichen Kriterien der Stelle (AGG). |
| 3. Cockpit | Die Einrichtung sieht ihre Bewerbungen live, mit Kennzahlen, Score-Ring und KI-Zusammenfassung: als Liste mit Filter und Sortierung oder als Pipeline (Neu, Kontaktiert, Gespräch, Eingestellt, Abgesagt), in der eine Karte per Drag-and-drop den Status wechselt. |
| 4. Erstkontakt | Ein Klick in der Detailansicht öffnet WhatsApp mit einem fertigen Text. Der Kontakt wird protokolliert und erscheint im Verlauf, der Status springt auf „Kontaktiert“. |
| 5. Reporting | n8n schreibt je Bewertung eine Zeile ohne Personendaten nach Airtable und benachrichtigt die Einrichtung per E-Mail. In der Demo fängt Mailpit alle E-Mails ab. |

Die KI gibt eine Empfehlung. Die Entscheidung trifft immer ein Mensch.

Die Startseite ist die **Anmeldung** mit den drei Demo-Zugängen. Von dort
führt ein Klick zur **Live-Demo** unter `/#/live`: links die Kurzbewerbung in
einem Handy, rechts das Cockpit der Demo-Klinik. Wer links absendet, sieht die
Bewerbung rechts ankommen und bewertet werden. Die Stellenliste liegt unter
`/#/stellen`.

## Design

Das Designsystem heißt „Kasack“, nach dem Oberteil der Pflegekleidung.

- **Farben:** Petrol (`#0f5263`) ist die ruhige Hauptfarbe, Honig (`#f2b94b`)
  der einzige warme Akzent für alles, was Aufmerksamkeit braucht, Leinenweiß
  (`#f7f5f1`) der Hintergrund. Moos, Bernstein und Rost tragen die Empfehlung
  der KI und stehen nie ohne Beschriftung.
- **Schrift:** Überschriften in Hedvig Letters Serif, Text und Bedienelemente
  in Atkinson Hyperlegible Next, einer Schrift, die für gute Lesbarkeit
  entwickelt wurde. Beide liegen über fontsource im Bundle, es geht kein Aufruf
  an Google Fonts.
- **Bewegung:** nur als Antwort auf ein Ereignis (neue Bewerbung, Score,
  Statuswechsel), 150 bis 300 ms, ohne Federn. Der Score-Ring nimmt sich als
  einzige Ausnahme 650 ms. `prefers-reduced-motion` schaltet Bewegung ab.
- **Bedienung:** alles per Tastatur, auch das Verschieben im Pipeline-Board.
  Strg/⌘ + K öffnet die Befehlspalette (Bewerbungen suchen, Seiten wechseln).
  Sichtbarer Fokus, Kontraste nach WCAG AA, Formulare mit echten Labels.
- **Zustände:** Skelette beim Laden, Hinweise für leere Listen, Toasts mit
  „Rückgängig“ nach einem Statuswechsel.
- **Tempo:** Die Kurzbewerbung zeigt zuerst die Stelle und holt das Formular
  direkt danach. Cockpit, Live-Demo und Login werden erst geladen, wenn sie
  jemand öffnet.

Die Screenshots erzeugt `node scripts/screenshots.mjs` gegen das lokale Setup
(alle wichtigen Ansichten in 390 px und 1440 px).

## Architektur

```mermaid
flowchart LR
  subgraph B["Browser · GitHub Pages (statische SPA)"]
    F["Kurzbewerbung<br/>öffentlich"]
    D["Cockpit<br/>mit Login"]
  end

  subgraph S["Supabase"]
    E1["Edge Function<br/>submit-application"]
    E2["Edge Function<br/>rescore-application"]
    A["Auth"]
    DB[("Postgres + RLS")]
  end

  subgraph L["Server bei Hetzner · Docker"]
    T["Caddy, HTTPS<br/>nur /webhook"]
    N["n8n<br/>Bewerbung bewerten"]
    M["Mailpit<br/>E-Mail"]
  end

  KI["Claude API"]
  AT["Airtable"]

  F -->|"Formular"| E1
  D -->|"Login"| A
  D -->|"lesen, Status, löschen"| DB
  D -->|"Erneut bewerten"| E2
  E1 -->|"speichert: neu / pending"| DB
  E1 -->|"Webhook + Secret"| T
  E2 -->|"Webhook + Secret"| T
  T --> N
  N -->|"nur fachliche Angaben"| KI
  N -->|"Score speichern"| DB
  N --> M
  N -->|"Zeile ohne Personendaten"| AT
```

| Baustein | Technik | Aufgabe |
| --- | --- | --- |
| Frontend | Vite, React, TypeScript, Tailwind, shadcn/ui | Statische SPA mit HashRouter auf GitHub Pages |
| Backend | Supabase: Postgres, Auth, Row Level Security, Edge Functions | Daten, Login, Mandantentrennung, Eingang der Bewerbungen |
| Automatisierung | n8n, selbst gehostet mit Docker Compose | Workflows „Bewerbung bewerten“ und „Leadflow“ |
| KI | Claude (Anthropic API) | Bewertung in einem festen JSON-Schema |
| Reporting | Airtable | Kennzahlen ohne Personendaten |
| Deployment | GitHub Actions | Prüfen, dann Seite (GitHub Pages) und Edge Functions (Supabase) veröffentlichen, bei jedem Push auf `main` |

### Weg einer Bewerbung

1. Die Pflegekraft sendet das Formular. Der Browser ruft die Edge Function
   `submit-application` auf, **nie n8n direkt**.
2. Die Edge Function prüft die Eingaben (zod), den Honeypot und das Rate-Limit
   und speichert die Bewerbung mit Status `neu` und `scoring_status = pending`.
3. Sie ruft den n8n-Webhook auf. Adresse und Secret stehen in den Supabase
   Secrets. Im Aufruf steht nur die ID der Bewerbung.
4. n8n lädt die fachlichen Angaben, fragt die KI, prüft die Antwort und
   schreibt Score und Zusammenfassung zurück nach Supabase.
5. Supabase Realtime meldet dem Cockpit, dass sich etwas geändert hat. Die
   neue Bewerbung gleitet in die Liste, zeigt „KI bewertet …“ und danach den
   Score-Ring mit „Von n8n bewertet“ und Zeitstempel.

**Ausfallsicher:** Ist n8n nicht erreichbar, bleibt die Bewerbung trotzdem
gespeichert. Nach 20 Sekunden zeigt das Cockpit „Bewertung ausstehend“, mit
„Erneut bewerten“ lässt sich die Bewertung nachholen.

**Realtime ist nur ein Signal:** Das Cockpit liest keine Daten aus dem
Ereignis, sondern lädt die Liste neu über die Data API, also durch RLS. Fällt
Realtime aus, aktualisiert sich die Liste trotzdem alle paar Sekunden.

### Datenmodell

| Tabelle | Inhalt |
| --- | --- |
| `clients` | Einrichtungen (Mandanten) |
| `jobs` | Stellen mit öffentlichem Text und internen Anforderungen für die KI |
| `applications` | Kurzbewerbungen mit Einwilligung, Status und KI-Bewertung |
| `profiles` | Zuordnung Benutzer → Einrichtung, Grundlage der Mandantentrennung |
| `messages` | Kontaktprotokoll je Bewerbung |
| `leads` | Arbeitgeber mit offenen Stellen, nur Firmendaten ([Bonus: Mini-Leadflow](#bonus-mini-leadflow)) |

### Ordner

```
src/                      Frontend (Seiten, Komponenten, Abfragen)
supabase/migrations/      Datenmodell, RLS, automatische Löschung
supabase/functions/       Edge Functions und gemeinsamer Code (zod-Schema, Telefonnummern)
supabase/seed.sql         Erfundene Demo-Daten und Demo-Logins
n8n/                      Docker Compose, Workflow-Export, Anleitung
landingpage.html          Landingpage einer Kampagne als eigene kleine Seite (Code in src/landing/)
scripts/                  Tunnel (npm run tunnel:start), Screenshots (node scripts/screenshots.mjs), Creatives (npm run creatives)
docs/screenshots/         Screenshots für diese README
docs/creatives/           Die neun Anzeigenbilder des Beispiels als PNG
tests/                    Integrationstests (RLS, Edge Functions) und Workflow-Tests
.github/workflows/        Prüfen und Veröffentlichen
```

## Setup

Voraussetzungen: Node.js 24, Docker Desktop, die
[Supabase CLI](https://supabase.com/docs/guides/cli) und Git.

### 1. Lokal starten

```bash
npm install

# Supabase lokal (Datenbank mit Migrationen und Demo-Daten)
supabase start
cp .env.example .env.local                 # Werte aus `supabase status` eintragen

# Edge Functions
cp supabase/functions/.env.example supabase/functions/.env
supabase functions serve --env-file supabase/functions/.env

# n8n (zweites Terminal), Details in n8n/README.md
cd n8n && cp .env.example .env             # ausfüllen
docker compose up -d --wait

# Frontend (drittes Terminal)
npm run dev                                # http://localhost:5173/bewerber-cockpit/
```

Lokale Werte, damit die Dienste sich finden:

| Datei | Variable | Wert |
| --- | --- | --- |
| `supabase/functions/.env` | `N8N_WEBHOOK_URL` | `http://host.docker.internal:5678/webhook/bewerbung-bewerten` |
| `supabase/functions/.env` und `n8n/.env` | `N8N_WEBHOOK_SECRET` | derselbe selbst erzeugte Wert |
| `n8n/.env` | `SUPABASE_URL` | `http://host.docker.internal:54321` |
| `n8n/.env` | `SUPABASE_SECRET_KEY` | Secret Key aus `supabase status` |

### 2. Supabase (gehostet)

1. Unter <https://supabase.com> ein Projekt anlegen, Region **EU (Frankfurt)**.
2. Projekt verbinden, Datenmodell und Demo-Daten einspielen:
   ```bash
   supabase login
   supabase link --project-ref <projekt-ref>
   supabase db push --include-seed
   ```
3. Secrets für die Edge Functions setzen:
   ```bash
   supabase secrets set \
     N8N_WEBHOOK_URL=https://<tunnel>/webhook/bewerbung-bewerten \
     N8N_WEBHOOK_SECRET=<derselbe Wert wie in n8n/.env> \
     ALLOWED_ORIGINS=https://<github-benutzer>.github.io \
     TRUSTED_IP_HEADER=cf-connecting-ip
   ```
   `TRUSTED_IP_HEADER` braucht das Rate-Limit, siehe
   [Rate-Limit](#rate-limit).
4. Edge Functions zum ersten Mal veröffentlichen:
   ```bash
   supabase functions deploy
   ```
   Danach übernimmt das GitHub Actions bei jedem Push auf `main` (siehe
   Schritt 5).
5. Im Dashboard unter **Authentication**:
   - **Sign In / Providers:** „Allow new users to sign up“ ausschalten. Es gibt
     nur die Demo-Logins aus den Seed-Daten.
   - **URL Configuration:** siehe nächster Abschnitt.

**Live-Aktualisierung:** Die Migration `…_realtime_applications.sql` nimmt die
Tabelle `applications` in die Publication `supabase_realtime` auf (nur INSERT
und UPDATE). Auf einem Projekt, das schon vorher eingerichtet war, reicht dafür
ein `supabase db push`. Ohne die Migration funktioniert das Cockpit weiter, neue
Bewerbungen erscheinen dann erst nach einigen Sekunden.

**Demo-Daten zurücksetzen:** `npm run demo:reset` führt `supabase/seed.sql` auf
dem verknüpften Projekt aus. Das Skript entfernt die Demo-Mandanten samt ihrer
Bewerbungen und legt sie neu an, auch die Beispiele für „Bewertung ausstehend“
und „Bewertung fehlgeschlagen“. Danach im Cockpit neu laden und bei Bedarf
erneut anmelden. Ohne CLI: den Inhalt der Datei im Dashboard im SQL Editor
ausführen.

### 3. Supabase Auth: Redirect-URLs

Dashboard → Authentication → URL Configuration:

| Feld | Wert |
| --- | --- |
| Site URL | `https://<github-benutzer>.github.io/bewerber-cockpit/` |
| Redirect URLs | `https://<github-benutzer>.github.io/bewerber-cockpit/**` |
| Redirect URLs (lokale Entwicklung) | `http://localhost:5173/bewerber-cockpit/**` |

Die Demo meldet mit E-Mail und Passwort an, dafür ist keine Weiterleitung
nötig. Die Einträge braucht Supabase, sobald E-Mails mit Links verschickt
werden (Passwort zurücksetzen, Einladung). Lokal stehen die Werte in
`supabase/config.toml`.

### 4. n8n lokal und Tunnel

Die Schritt-für-Schritt-Anleitung steht in [`n8n/README.md`](n8n/README.md):
einrichten, starten, stoppen, Workflow importieren und veröffentlichen, Tunnel.

**Live-Demo:** n8n läuft seit 17.12.2026 auf einem Server bei Hetzner unter
`https://n8n.ghassanabukhaled.com`, Editor über `npm run n8n:server`. Details im
Abschnitt „Live-Betrieb“ von [`n8n/README.md`](n8n/README.md). Der Tunnel ist
nur noch für Tests ohne Server da.

Kurzfassung, im Projektordner (vorher `n8n/.env` ausfüllen):

| Befehl | Was er macht |
| --- | --- |
| `npm run n8n:start` | Startet n8n und Mailpit und wartet, bis n8n bereit ist |
| `npm run n8n:import` | Importiert Mail-Zugang und beide Workflows, veröffentlicht „Bewerbung bewerten“ |
| `npm run tunnel:start` | Startet einen neuen Tunnel, setzt seine Adresse als Supabase Secret `N8N_WEBHOOK_URL` und prüft den Webhook von außen |
| `npm run tunnel:stop` | Stoppt nur den Tunnel, n8n läuft weiter |
| `npm run n8n:stop` | Stoppt n8n, Mailpit und Tunnel. Die Daten bleiben erhalten |

Reihenfolge beim ersten Mal: `n8n:start`, Owner-Konto unter
<http://localhost:5678> anlegen, `n8n:import`, `tunnel:start`.

`tunnel:start` braucht die Supabase CLI und ein verknüpftes Projekt
(`supabase link`, Schritt 2). Die Adresse des Tunnels ändert sich bei jedem
Start, deshalb erledigt der Befehl beides zusammen.

### 5. GitHub Pages

1. Auf GitHub ein öffentliches Repository `bewerber-cockpit` anlegen und pushen:
   ```bash
   git remote add origin git@github.com:<github-benutzer>/bewerber-cockpit.git
   git push -u origin main
   ```
2. Settings → Pages → Source: **GitHub Actions**.
3. Settings → Secrets and variables → Actions → **Variables**:

   | Variable | Wert |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://<projekt-ref>.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
   | `SUPABASE_PROJECT_REF` | `<projekt-ref>` |

   Diese Werte sind öffentlich, sie stehen ohnehin im Browser. Der Secret Key
   gehört nicht hierher.
4. Settings → Secrets and variables → Actions → **Secrets**:
   `SUPABASE_ACCESS_TOKEN`, ein Access Token aus dem Supabase-Dashboard
   (Account → Access Tokens). Damit veröffentlicht der Workflow die Edge
   Functions. Den Token auf dieses eine Projekt und auf Edge Functions
   beschränken und ein Ablaufdatum setzen, keinen Token mit vollem
   Kontozugriff („Legacy“) verwenden.
5. Unter Actions den Workflow „Prüfen und veröffentlichen“ erneut starten.

Der Basispfad richtet sich nach dem Namen des Repositorys. Heißt es anders,
passt der Workflow den Pfad von selbst an.

### 6. Vor der Demo

1. Supabase-Dashboard öffnen: Projekte im kostenlosen Tarif pausieren nach
   längerer Inaktivität. Bei Bedarf `npm run demo:reset` für frische Demo-Daten.
2. n8n läuft dauerhaft auf dem Server bei Hetzner. Kein Tunnel nötig, nur
   `npm run n8n:server` öffnen, wenn der Editor gezeigt werden soll.
3. Auf der Live-Demo-Seite eine Beispiel-Bewerbung absenden und prüfen, dass
   rechts der Score-Ring mit „Von n8n bewertet“ erscheint.

### Kosten

| Dienst | Kosten |
| --- | --- |
| Supabase, GitHub Pages, Airtable | kostenloser Tarif genügt |
| n8n, Mailpit | kostenlos (selbst gehostet) |
| Server bei Hetzner (cx23) | rund 6,50 € im Monat |
| Claude API | nach Verbrauch, geschätzt 1–2 Cent je Bewertung |

Ein Tageslimit von 200 Bewertungen über alle Nutzer begrenzt die KI-Kosten der
öffentlichen Demo.

## Sicherheit und DSGVO

### Schlüssel und Zugriff

- **Im Browser steht nur der Publishable Key** (früher „anon key“). Der Secret
  Key liegt nur in Supabase und in der lokalen `n8n/.env`. Der Build bricht ab,
  wenn ein Secret Key im Bundle landet.
- **Jeder Datenzugriff läuft über Row Level Security.** Jede Zeile mit
  Bewerberdaten trägt eine `client_id`. Ein Benutzer sieht nur die Daten seiner
  Einrichtung. Das Frontend filtert nicht selbst nach Mandant: Die Datenbank
  entscheidet. Integrationstests prüfen das mit zwei Mandanten.
- **Rechte so klein wie möglich:** Angemeldete Benutzer dürfen bei einer
  Bewerbung nur den Status ändern. Die Bewertung schreibt nur n8n.
- **Der Browser ruft n8n nie direkt auf.** Nur die Edge Functions kennen die
  Adresse und das Secret des Webhooks.
- **Secrets stehen nur in Supabase Secrets, in der lokalen `n8n/.env` oder als
  GitHub-Actions-Secret** (`SUPABASE_ACCESS_TOKEN`, nur für das Veröffentlichen
  der Edge Functions). Im Repository liegen nur Vorlagen: `.env.example`,
  `supabase/functions/.env.example`, `n8n/.env.example`.
- **n8n ist von außen nicht bedienbar:** Caddy auf dem Server lässt nur
  `POST /webhook/…` durch, und der Webhook verlangt das Secret.
- Die Demo-Logins sind absichtlich öffentlich. Sie zeigen nur erfundene Daten.
  Selbst registrieren kann sich niemand.
- Die Agentur-Rolle sieht Leads und die Seite „Onboarding“, aber keine
  Bewerberdaten. Leads schreibt ausschließlich der n8n-Workflow.

### Eingaben und Missbrauch

- **Validierung auf dem Server:** dasselbe zod-Schema im Browser (schnelle
  Rückmeldung) und in der Edge Function (das zählt).
- **Honeypot:** ein unsichtbares Feld, das nur Bots ausfüllen.
- **CORS:** `ALLOWED_ORIGINS` beschränkt, welche Websites die Edge Functions
  aus dem Browser aufrufen dürfen.
- **Prompt Injection:** Der Freitext der Bewerbung wird bereinigt und im Prompt
  als Angabe markiert, nicht als Anweisung. Die Antwort der KI wird geprüft,
  bevor etwas gespeichert wird.

### Rate-Limit

| Aktion | Grenze |
| --- | --- |
| Kurzbewerbung | 10 am Tag (letzte 24 Stunden) je Absender |
| „Erneut bewerten“ | 10 in 10 Minuten je Benutzer |
| „Kundendaten auslesen“ | 10 in 10 Minuten je Benutzer |
| Alles zusammen | 200 am Tag (schützt vor KI-Kosten) |

Der Absender wird über die IP-Adresse erkannt. Gespeichert wird nur ein
gesalzener Hash, nie die Adresse selbst, und der Zähler wird nach spätestens
zwei Tagen gelöscht.

Welcher Header die echte Adresse enthält, hängt vom Hosting ab. Deshalb ist es
eine Einstellung (Secret `TRUSTED_IP_HEADER`) und kein Raten:

- **Gehostetes Supabase:** `TRUSTED_IP_HEADER=cf-connecting-ip`. Am 07.12.2026
  am Live-Projekt geprüft: Der letzte Eintrag von `X-Forwarded-For` ist dort ein
  Proxy von Supabase, also für alle Besucher gleich. `cf-connecting-ip` enthält
  die Adresse des Besuchers. Schickt ein Besucher den Header selbst mit, lehnt
  Cloudflare die Anfrage ab (403).
- **Ohne das Secret** (lokal, eigenes Hosting): Es zählt der letzte Eintrag von
  `X-Forwarded-For`, den der Proxy direkt vor der Funktion anhängt.

Das Tageslimit gilt unabhängig davon.

### DSGVO

- **Einwilligung:** Pflichtfeld im Formular. Der Server speichert Zeitpunkt und
  Version des Einwilligungstextes (Nachweis nach Art. 7 DSGVO).
- **Datensparsamkeit:** Das Formular fragt nur ab, was für den Erstkontakt
  nötig ist. Kein Lebenslauf, kein Geburtsdatum, kein Foto.
- **KI:** Name, Telefonnummer und E-Mail-Adresse gehen nicht an die KI, nicht
  in die E-Mail und nicht nach Airtable.
- **Löschen:** Im Cockpit löscht ein Klick die Bewerbung samt
  Kontaktprotokoll. Zusätzlich löscht ein täglicher Job (`pg_cron`) alle
  Bewerbungen nach 6 Monaten.
- **Keine automatische Entscheidung (Art. 22 DSGVO):** Die KI empfiehlt, ein
  Mensch entscheidet. Das steht auch im Cockpit.
- **AGG:** Der Prompt bewertet nur fachliche Kriterien der Stelle. Alter,
  Geschlecht, Herkunft, Religion, Behinderung, sexuelle Identität und
  Familienstand dürfen den Score nicht beeinflussen.
- **Speicherort:** Supabase in der EU. n8n läuft auf dem eigenen Rechner,
  löscht Ausführungsdaten nach 7 Tagen und sendet keine Telemetrie.

### Für den echten Betrieb noch nötig

Die Demo ist kein fertiges Produkt. Vor echten Bewerberdaten braucht es:
Verträge zur Auftragsverarbeitung (Supabase, Anthropic, Hosting), eine
geprüfte Datenschutzerklärung mit Impressum, eine Datenschutz-Folgenabschätzung
für die KI-Bewertung und persönliche Benutzerkonten statt Demo-Logins.

## Tests und Qualität

```bash
npm run check              # Lint, Typecheck, Unit-Tests
npm run test:integration   # gegen das lokale Supabase (vorher: supabase start, functions serve)
```

| Was | Wo |
| --- | --- |
| Telefonnummern nach E.164 | `supabase/functions/_shared/phone.test.ts` |
| zod-Schema der Kurzbewerbung | `supabase/functions/_shared/application-schema.test.ts` |
| Edge Functions (Logik) | `supabase/functions/*/handler.test.ts` |
| Webhook-Aufruf, CORS, IP-Hash | `supabase/functions/_shared/*.test.ts` |
| WhatsApp-Link und Erstkontakt-Text | `src/lib/whatsapp.test.ts` |
| Kennzahlen, Verlauf, 20-Sekunden-Uhr der Bewertung, Beispiel-Bewerbungen | `src/lib/{kpis,timeline,scoring-clock,sample-applicants}.test.ts` |
| Du-Ansprache der Fehlermeldungen im Formular | `src/lib/informal.test.ts` |
| Mandantentrennung (RLS) mit zwei Logins | `tests/integration/rls.test.ts` |
| Edge Functions gegen die echte Datenbank | `tests/integration/functions.test.ts` |
| n8n-Workflow: Datensparsamkeit, AGG, Prüfung der KI-Antwort | `tests/n8n/bewerbung-bewerten.test.ts` |
| Leadflow: nur Firmendaten, keine Dubletten, kein E-Mail-Versand | `tests/n8n/leadflow.test.ts` |
| Kundendaten auslesen: Zitatprüfung, Widerspruch, Lücke, zweiter Versuch | `tests/n8n/kundendaten-auslesen.test.ts` |
| Seite „Onboarding“: offene Punkte, Entscheidungen, Belegstellen, Textvorlage | `src/lib/customer-data.test.ts` |
| Kampagne: nur bestätigte Fakten, wörtliche Zitate, Satzmuster ohne eigene Fakten, AGG, Meta-JSON | `src/lib/campaign/campaign.test.ts` |
| Freigabe: Prüfliste, Testbewerbung, wer und wann | `src/lib/campaign/approval.test.ts` |

GitHub Actions führt Lint, Typecheck und Unit-Tests bei jedem Push aus.
Veröffentlicht werden die Seite und die Edge Functions nur, wenn alles grün
ist. Die n8n-Workflows laufen lokal und werden mit `npm run n8n:import`
eingespielt.

## WhatsApp: Stufe 1 und Stufe 2

**Stufe 1 (umgesetzt):** Der Button öffnet einen `wa.me`-Link mit einem fertigen
Text (Vorname, Stelle, Einrichtung). Die Nachricht geht vom eigenen WhatsApp
der Personalabteilung aus. Die Telefonnummer liegt im Format E.164 vor. Der
Kontakt wird in `messages` protokolliert, der Status springt auf „Kontaktiert“.
Das kostet nichts und braucht kein Meta-Konto.

**Stufe 2 (vorbereitet, nicht aktiv):** Versand über die WhatsApp Business
Cloud API von der Nummer der Einrichtung. Die Schnittstelle steht in
`supabase/functions/_shared/whatsapp-cloud-api.ts`. Was dafür nötig ist, steht
unter [Nächste Schritte](#whatsapp-business-api).

## Bonus: Mini-Leadflow

Ein zweiter n8n-Workflow zeigt der Agentur, welche Arbeitgeber in einer Region
gerade Pflegepersonal suchen.

1. **Quelle lesen:** öffentliche Stellenanzeigen für Pflegeberufe in einer
   Region. Der Workflow läuft werktags um 7 Uhr oder per Klick.
2. **Nach Arbeitgeber gruppieren:** je Arbeitgeber und Ort ein Eintrag mit der
   Zahl der offenen Stellen. Dieselbe Anzeige zählt nur einmal.
3. **KI ordnet ein:** je Arbeitgeber eine eigene Anfrage. Ergebnis:
   Krankenhaus, Pflegeheim, ambulante Pflege oder Sonstige, dazu ein
   Bedarfs-Score von 0 bis 100 mit einem Satz Begründung. Ist eine Antwort
   ungültig, wird nichts gespeichert.
4. **Speichern ohne Dubletten:** Upsert in die Tabelle `leads` auf einem
   eindeutigen Schlüssel aus Arbeitgeber und Ort.
5. **Anzeigen:** Seite „Leads“ im Cockpit, sichtbar nur für die Agentur-Rolle.

Export: [`n8n/leadflow.json`](n8n/leadflow.json). Import und Start stehen in
[`n8n/README.md`](n8n/README.md).

### Warum eine Beispiel-CSV und nicht die Jobsuche der Bundesagentur?

Vor dem Bau habe ich geprüft, ob die Jobsuche-API der Bundesagentur für Arbeit
nutzbar ist (Stand Dezember 2026):

- Die Schnittstelle ist technisch erreichbar und bei
  [bund.dev](https://github.com/bundesAPI/jobsuche-api) dokumentiert. Dort steht
  aber auch: Eine offizielle API für Stellenangebote bietet die Bundesagentur
  nicht an.
- Die [Nutzungsbedingungen](https://www.arbeitsagentur.de/nutzungsbedingungen)
  des Portals (§ 2a Abs. 3) untersagen Robots und ähnliche Technik sowie nicht
  autorisierte Schnittstellen, um Inhalte zur Datensammlung auszulesen. § 6d
  untersagt Personalvermittlern, mit dem Portal einen eigenen Stellenpool
  aufzubauen.

Für eine Recruiting-Agentur ist das genau der Anwendungsfall, der nicht erlaubt
ist. Die Demo liest deshalb `n8n/beispiel-stellenanzeigen.csv` mit erfundenen
Anzeigen. Für den echten Betrieb kommt eine Quelle mit klarer Erlaubnis in
Frage, zum Beispiel ein Vertrag mit einer Jobbörse oder die Anzeigen der
eigenen Kunden. Getauscht wird dann nur der erste Knoten des Workflows.

### Regeln

- **Nur Firmendaten:** Name, Ort, Zahl der offenen Stellen, Quelle. Der
  Workflow liest aus jeder Anzeige genau drei Spalten. Ansprechpersonen,
  E-Mail-Adressen und Telefonnummern werden nicht übernommen.
- **Kein automatischer Versand (UWG):** Der Workflow endet mit dem Speichern.
  Werbung per E-Mail ohne Einwilligung wäre unzulässig. Ob und wie ein
  Arbeitgeber angesprochen wird, entscheidet ein Mensch.

## Prototyp: Kundendaten auslesen

Bevor eine Kampagne startet, füllt der Kunde einen Fragebogen aus, und es gibt
ein Onboarding-Gespräch. Die Seite „Onboarding“ im Cockpit macht aus beiden
Texten geprüfte Kundendaten für Landingpage und Anzeigen: Zielgruppe, Benefits,
Gehalt, Standort und Tonalität. Sichtbar ist sie nur für die Agentur-Rolle.

Auch als eigenes Projekt, ohne Anmeldung: [Kampagnen-Studio](https://github.com/ghassanabukhaled/kampagnen-studio) · [Live](https://ghassanabukhaled.github.io/kampagnen-studio/)

| Offene Punkte zuerst | Nach der Klärung durch einen Menschen |
| --- | --- |
| ![Seite Onboarding: zwei offene Punkte, der Widerspruch beim Gehalt mit beiden Werten nebeneinander, rechts die Originaltexte mit markierten Belegstellen](docs/screenshots/onboarding-offen.png) | ![Seite Onboarding: beide Punkte von Hand geklärt, Status „Bereit für Landingpage und Anzeigen“](docs/screenshots/onboarding-bereit.png) |

1. **Auslesen:** Die KI trägt zu jedem Feld Angaben ein, jede mit Wert, Quelle
   und wörtlichem Zitat. Sie entscheidet nichts.
2. **Prüfen:** Code, nicht die KI, sucht jedes Zitat im Originaltext, erkennt
   Widersprüche zwischen Fragebogen und Gespräch und fehlende Pflichtfelder.
3. **Zeigen:** Die Seite beginnt mit den offenen Punkten. Ein Klick auf ein
   Zitat zeigt die Stelle im Originaltext.
4. **Klären:** Ein Mensch wählt bei einem Widerspruch den richtigen Wert oder
   trägt die Antwort des Kunden ein. Die Rückfrage an den Kunden steht als
   fertiger Text bereit.
5. **Weitergeben:** „Daraus entsteht“ zeigt die Überschrift der Landingpage und
   einen Anzeigentext aus einer festen Vorlage. Erst wenn nichts mehr offen
   ist, gelten die Daten als bereit, und „Landingpage & Creatives erzeugen“
   wird aktiv (siehe nächster Abschnitt).

Regeln:

- **Die KI wählt nicht und rät nicht.** Bei einem Widerspruch bleiben beide
  Werte stehen. Zu einer Lücke entsteht eine Frage an den Kunden.
- **Vertrauliches bleibt intern.** Was im Gespräch „unter uns“ gesagt wurde,
  steht in einem eigenen Block und erreicht die Textvorlage nie.
- **Kein Wert ohne Beleg.** Ein Zitat, das nicht im Text steht, markiert das
  Feld. Es geht nicht ungeprüft weiter.
- **Gespeichert wird erst mit der Bestätigung.** Dann landen Daten und
  Entscheidungen im Kampagnen-Datensatz (nächster Abschnitt). Der Browser
  spricht nie direkt mit n8n, dazwischen steht die Edge Function
  `extract-customer-data`.

Export: [`n8n/kundendaten-auslesen.json`](n8n/kundendaten-auslesen.json).
Import, Start und Grenzen stehen in [`n8n/README.md`](n8n/README.md),
Abschnitt 10.

## Prototyp: Landingpage, Creatives und Freigabe

Nach Schritt 3 folgen Schritt 4 (Landingpage und Anzeigen) und Schritt 5
(Freigabe). Sind alle Punkte geklärt, legt „Landingpage & Creatives
erzeugen“ einen Kampagnen-Datensatz an und öffnet die Seite „Kampagne“. Sie ist
nur für die Agentur-Rolle sichtbar.

Auch als eigenes Projekt, ohne Anmeldung: [Kampagnen-Studio](https://github.com/ghassanabukhaled/kampagnen-studio) · [Live](https://ghassanabukhaled.github.io/kampagnen-studio/)

| Texte wählen, Vorschau im Handy | Creatives und Anzeigentexte je Blickwinkel | Nach der Freigabe |
| --- | --- | --- |
| ![Seite Kampagne: links die Textvarianten für die Zeile unter dem Titel, rechts die echte Landingpage in einem Handy-Rahmen](docs/screenshots/kampagne-landingpage.png) | ![Seite Kampagne, Creatives: Reiter Gehalt, Team und Flexibilität, darunter die drei Formate des Blickwinkels Gehalt, rechts die Anzeige im Handy](docs/screenshots/kampagne-creatives.png) | ![Seite Kampagne, Freigabe: Prüfliste, Status „Kampagne pausiert angelegt (Demo)“ und das JSON für die Meta Marketing API](docs/screenshots/kampagne-freigegeben.png) |

| Landingpage am Handy | „Quellen anzeigen“ | Creative „Gehalt“ 4:5 | Creative „Team“ 4:5 |
| --- | --- | --- | --- |
| ![Landingpage am Handy: Pflegefachkraft (m/w/d) in Bad Oldesloe, ab 3.800 € brutto, Button „In 60 Sekunden bewerben“, darunter eine gezeichnete Wiese mit Kranichen](docs/screenshots/landingpage-handy.png) | ![Dieselbe Seite mit eingeschalteten Quellen: alle Texte aus den Kundendaten sind markiert](docs/screenshots/landingpage-quellen.png) | ![Anzeige im Format 4:5 mit „ab 3.800 €“ als großer Zahl](docs/creatives/haus-kranichwiese-gehalt-1080x1350.png) | ![Anzeige im Format 4:5 mit „Verstärke unser Team in Bad Oldesloe“ auf dunklem Feld](docs/creatives/haus-kranichwiese-team-1080x1350.png) |

1. **Landingpage:** eine eigene kleine Seite, `landingpage.html?kampagne=<id>`,
   ohne Login und ohne Supabase-Code. Jeder Abschnitt erscheint nur, wenn seine
   Daten bestätigt sind: Titel mit Ort und stärkstem Vorteil, Benefits,
   „Dein Alltag bei uns“, Gehalt und Rahmen, ein Zitat, das Kurzformular ohne
   Lebenslauf, drei Fragen und Antworten, Fußzeile mit Platzhaltern für
   Impressum und Datenschutz.
2. **Creatives:** drei Blickwinkel (Gehalt, Team, Flexibilität) in 1080 × 1080,
   1080 × 1350 und 1080 × 1920. Im Cockpit hat jeder Blickwinkel einen Reiter
   mit seinen drei Formaten und drei Anzeigentexten (Primärtext, Überschrift,
   „Jetzt bewerben“), daneben eine neutrale Vorschau im Feed und als Story. Die
   Vorlagen sind HTML in echten Pixeln; `npm run creatives` exportiert sie mit
   Playwright als PNG nach `docs/creatives/` (der Dev-Server muss laufen).
3. **Freigabe:** Code prüft Pflichtfelder, „(m/w/d)“, eine AGG-Wortliste,
   interne Notizen in Texten, den Link zur Landingpage und ob eine
   Testbewerbung angekommen ist. Ein Mensch bestätigt, dass der Kunde dem Zitat
   zugestimmt hat, wählt Texte und Creatives und klickt „Freigeben“. Danach
   steht im Datensatz „Kampagne pausiert angelegt (Demo)“, mit wer und wann.
   Die Seite zeigt das JSON, das an die Meta Marketing API ginge. Gesendet
   wird nichts.

Regeln:

- **Nur bestätigte Daten.** Landingpage und Creatives lesen nur die Fakten aus
  Schritt 3: ohne offene Punkte und ohne den Block „Intern“. Fehlt ein Feld,
  fehlt sein Abschnitt. Nichts wird ergänzt.
- **Feste Vorlage, die KI schreibt nur Varianten.** Die Layouts sind fest. Die
  Textvarianten sind Satzmuster mit Platzhaltern, einmal mit KI im Ton „du“ und
  „Sie“ geschrieben und dann geprüft (`src/lib/campaign/patterns.ts`). Die
  Anrede kommt aus dem Feld „Tonalität“. Tests stellen sicher, dass kein Muster
  eine eigene Zahl oder einen eigenen Fakt mitbringt. Ein Mensch wählt die
  Variante. Im Betrieb würde ein n8n-Schritt neue Muster im selben Format
  liefern.
- **„Quellen anzeigen“.** Jeder Text aus den Daten ist markiert. Ein Tipp zeigt
  Feld, Wert und das wörtliche Zitat aus Fragebogen oder Gespräch.
- **Zitate nur wörtlich.** Vorschläge sind ganze Redebeiträge des Kunden aus dem
  Transkript, die einen bestätigten Fakt belegen. Sätze der Agentur und
  Vertrauliches sind ausgeschlossen.
- **AGG und (m/w/d).** Der Stellentitel trägt immer „(m/w/d)“. Die Wortliste
  prüft alle ausgehenden Texte auf Alter, Geschlecht, Herkunft, Religion und
  Familienstand. Sie ersetzt keine Rechtsprüfung.
- **Meta: Sonderkategorie „Beschäftigung“.** Das JSON setzt
  `special_ad_categories: ["EMPLOYMENT"]` und überall den Status `PAUSED`:
  kein Targeting nach Geschlecht oder Postleitzahl, Alter 18 bis 65, Umkreis
  25 km um den Ort. Die 25 km sind eine Annahme nach Metas Hilfeseiten und vor
  dem Start zu prüfen. Was der Datensatz nicht kennt (Seite, Budget, Orts-ID,
  Bilder nach dem Upload), bleibt als Platzhalter in `<…>` sichtbar.
- **Alles erfunden.** „Haus Kranichwiese“ ist ein erfundener Name. Logo und
  Bilder sind eigene SVG-Zeichnungen mit dem Hinweis „Beispielbild“. Keine
  Fotos von Menschen, keine Marken, und die Handy-Vorschau ahmt keine echte App
  nach. Jede Seite trägt „Demo – fiktiver Kunde, fiktive Daten“.

**Wo die Daten liegen:** Im Prototyp liegt der Kampagnen-Datensatz im
`localStorage` des Browsers (`src/lib/campaign/store.ts`): die Daten aus
Schritt 3, die Entscheidungen, wer bestätigt hat, die Auswahl, die
Testbewerbungen, die Freigabe und der Verlauf. So lesen Cockpit, Vorschau und
Landingpage im eigenen Tab denselben Datensatz, ohne Datenbankmigration. Im
Betrieb wird daraus eine Tabelle `campaigns` mit denselben Feldern und RLS.

**Ohne n8n:** Die Seite „Kampagne“ bietet „Mit Beispieldaten öffnen“. Die
Landingpage läuft auch allein mit `landingpage.html?beispiel`.

**Gestaltung und Messwerte:** Farben aus dem Logo (Moorgrün, Wiesengrün,
Halm), Schriften Besley und Figtree, selbst gehostet. Bewegung mit `motion`,
150 bis 400 ms, und mit `prefers-reduced-motion` ohne Bewegung. Lighthouse
mobil auf dem Produktions-Build: Performance 97 bis 98, Barrierefreiheit 100,
Best Practices 100. SEO 60, weil die Demo-Seite absichtlich `noindex` setzt.
JavaScript der Landingpage: etwa 134 KB gzip.

## Nächste Schritte

### WhatsApp Business API

1. Meta-Business-Konto verifizieren, WhatsApp-Business-Konto und Nummer anlegen.
2. Vorlage für den Erstkontakt bei Meta freigeben lassen, zum Beispiel
   `bewerbung_erstkontakt`. Ein Unternehmen darf ein Gespräch nur mit einer
   freigegebenen Vorlage beginnen.
3. Eigene Einwilligung im Formular: „Ich möchte per WhatsApp kontaktiert werden.“
4. Edge Function `send-whatsapp`, die die vorbereitete Schnittstelle nutzt. Das
   Zugriffstoken liegt als Supabase Secret vor, nie im Browser.
5. Webhook von Meta für Zustellstatus und Antworten: Antworten landen als
   eingehende Nachricht im Kontaktprotokoll.

Damit lässt sich der Erstkontakt automatisch auslösen, sobald der Score über
einer Schwelle liegt.

### Make als Alternative zu n8n

Der Workflow lässt sich in Make nachbauen. Die Schnittstelle bleibt gleich:
Supabase ruft einen Webhook mit Secret auf und bekommt den Score zurück in die
Datenbank geschrieben. Am Frontend ändert sich nichts.

| | n8n (selbst gehostet) | Make |
| --- | --- | --- |
| Betrieb | eigener Rechner oder Server | Cloud, kein Hosting nötig |
| Daten | bleiben auf der eigenen Infrastruktur | laufen über Make, Vertrag zur Auftragsverarbeitung nötig |
| Kosten | Server | je Operation |
| Stärke | eigener Code, Export als Datei im Repository | schnell eingerichtet, viele fertige Module |

Make passt, wenn Fachabteilungen Abläufe selbst pflegen sollen. n8n passt, wenn
Bewerberdaten die eigene Infrastruktur nicht verlassen sollen.

### Hosting bei Hetzner

Seit 17.12.2026 läuft n8n auf einem kleinen Server bei Hetzner (Nürnberg). Die
Einzelheiten stehen in [`n8n/README.md`](n8n/README.md), Abschnitt „Live-Betrieb“.

Erledigt:

1. Server mit Docker, `n8n/server/docker-compose.yml`.
2. Caddy mit eigener Domain und HTTPS statt des Tunnels: weiterhin nur
   `/webhook/…` öffentlich, der Editor nur über einen SSH-Tunnel.
3. Firewall (nur 22, 80, 443), Login nur per SSH-Schlüssel, automatische
   Sicherheitsupdates.

Offen:

1. Backups (Hetzner-Backups oder Postgres statt SQLite mit täglicher Sicherung).
2. Überwachung mit Alarm bei fehlgeschlagenen Ausführungen.
3. Echter E-Mail-Versand statt Mailpit.

Damit entfällt die wechselnde Tunnel-Adresse, und die Demo hängt nicht mehr an
einem laufenden Laptop.

### Weitere Ideen

- Eingangsbestätigung per E-Mail an die Bewerber:innen.
- Echter E-Mail-Versand an die Einrichtung (SMTP-Zugang in n8n statt Mailpit).
- Benachrichtigung, wenn eine Bewertung fehlschlägt.
- Stellen im Cockpit anlegen und bearbeiten.

## Skript für das Demo-Video (2 Minuten)

Vorbereitung: `npm run n8n:server` läuft (Editor des Servers), `npm run demo:reset` für frische Daten.
Offen sind drei Browser-Tabs (Live-Demo unter `/#/live`, n8n, Mailpit).
Das Browserfenster ist mindestens 1280 px breit, damit Handy und Cockpit
nebeneinander stehen.

| Zeit | Was ich zeige | Was ich sage |
| --- | --- | --- |
| 0:00–0:15 | Live-Demo-Seite: links das Handy, rechts das Cockpit | „Pflegekräfte bewerben sich am Handy. Dauert das länger als eine Minute oder kommt die Antwort erst nach Tagen, sind sie weg. Links sehen Sie die Kurzbewerbung, rechts das Cockpit der Klinik. Beides läuft live.“ |
| 0:15–0:35 | „Beispiel-Bewerbung ausfüllen“ klicken, die drei Schritte durchgehen, Einwilligung anhaken, absenden | „Drei kurze Schritte, kein Lebenslauf, nur die Angaben, die für den Erstkontakt zählen. Die Einwilligung nach DSGVO wird mit Zeitstempel gespeichert.“ |
| 0:35–0:55 | Rechts: Die Bewerbung gleitet in die Liste, „KI bewertet …“, dann erscheint der Score-Ring | „Die Bewerbung ist sofort im Cockpit. Jetzt bewertet die KI, und da ist das Ergebnis: Score, zwei Sätze Zusammenfassung, eine Empfehlung. Die Entscheidung trifft ein Mensch.“ |
| 0:55–1:15 | n8n: grüne Ausführung, Knoten von links nach rechts, dann Mailpit und Airtable | „Bewertet hat das ein n8n-Workflow. Supabase ruft ihn per Webhook mit Secret auf. Die KI bekommt nur fachliche Angaben, keinen Namen, keine Telefonnummer, und bewertet nur nach den Kriterien der Stelle. Danach gehen eine E-Mail an die Einrichtung und eine Zeile ins Reporting.“ |
| 1:15–1:35 | Zurück zur Live-Demo, die neue Bewerbung anklicken: Seitenleiste mit Stärken, offenen Fragen und Verlauf. „Per WhatsApp kontaktieren“ klicken | „Ein Klick auf die Bewerbung zeigt Stärken, offene Fragen und den Verlauf. Noch ein Klick öffnet WhatsApp mit einem fertigen Text. Der Kontakt wird protokolliert, der Status springt auf Kontaktiert.“ |
| 1:35–1:50 | „Cockpit öffnen“, auf „Pipeline“ umschalten, eine Karte nach „Gespräch“ ziehen. Dann Strg/⌘ + K und einen Namen tippen | „Dieselben Bewerbungen als Pipeline: Karte ziehen, Status geändert. Mit Strg K finde ich jede Bewerbung sofort.“ |
| 1:50–2:00 | Abmelden, als Pflegeheim anmelden (andere Bewerbungen), dann das Architekturdiagramm aus dieser README | „Jede Einrichtung sieht nur ihre eigenen Daten, das erzwingt die Datenbank. Gebaut mit React, Supabase, n8n und Claude. Vielen Dank.“ |

Läuft n8n während der Aufnahme nicht, bleibt die Demo ruhig: Die Zeile zeigt
nach 20 Sekunden „Bewertung ausstehend“, und „Erneut bewerten“ in der
Seitenleiste holt die Bewertung nach.
