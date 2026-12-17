# n8n lokal: Workflow „Bewerbung bewerten“

n8n läuft selbst gehostet mit Docker Compose. Supabase ruft den Workflow über
einen Webhook auf, der Browser nie.

**Live seit 17.12.2026:** Die Live-Demo nutzt n8n auf einem eigenen Server bei
Hetzner, nicht mehr den eigenen Rechner. Siehe [Live-Betrieb](#live-betrieb-server-bei-hetzner).
Die Abschnitte 1 bis 3 beschreiben n8n auf dem eigenen Rechner (Entwicklung, Tests).

| Datei | Zweck |
| --- | --- |
| `docker-compose.yml` | n8n, Mailpit (fängt E-Mails ab), optional Tunnel |
| `.env.example` | Vorlage für alle Geheimnisse und Einstellungen |
| `bewerbung-bewerten.json` | Export des Workflows „Bewerbung bewerten“ |
| `leadflow.json` | Export des Workflows „Leadflow“ (Bonus, Abschnitt 9) |
| `kundendaten-auslesen.json` | Export des Workflows „Kundendaten auslesen“ (Prototyp, Abschnitt 10) |
| `beispiel-stellenanzeigen.csv` | Erfundene Stellenanzeigen als Quelle für den Leadflow |
| `credentials.mailpit.json` | SMTP-Zugang zum lokalen Mailpit (enthält kein Geheimnis) |
| `Caddyfile` | Proxy vor dem Tunnel: lässt nur Webhook-Aufrufe durch |
| `mock-ki.mjs` | Test-Server statt der echten KI (ohne Kosten) |
| `server/` | `docker-compose.yml` und `Caddyfile` des Live-Servers bei Hetzner |

Voraussetzung: Docker Desktop läuft. Alle Befehle im Ordner `n8n/` ausführen.

## 1. Einrichten (einmalig)

1. Vorlage kopieren:
   ```bash
   cp .env.example .env
   ```
2. `.env` ausfüllen:

   | Variable | Woher |
   | --- | --- |
   | `N8N_ENCRYPTION_KEY` | selbst erzeugen: `openssl rand -hex 32` |
   | `N8N_WEBHOOK_SECRET` | selbst erzeugen: `openssl rand -hex 32`. Derselbe Wert kommt als Secret zu Supabase. |
   | `SUPABASE_URL` | Supabase-Dashboard → Project Settings → API |
   | `SUPABASE_SECRET_KEY` | Supabase-Dashboard → Project Settings → API Keys → Secret key |
   | `ANTHROPIC_API_KEY` | Claude Console → API Keys |
   | `DASHBOARD_URL` | Adresse der veröffentlichten Seite (GitHub Pages) |
   | `AIRTABLE_…` | optional, siehe Abschnitt 5 |

3. Starten:
   ```bash
   docker compose up -d --wait
   ```
   `--wait` kehrt erst zurück, wenn n8n bereit ist. Der erste Start dauert etwa
   eine halbe Minute, weil n8n seine Datenbank einrichtet.
4. <http://localhost:5678> öffnen und das **Owner-Konto** anlegen (E-Mail und
   Passwort). Das Konto liegt nur lokal im Docker-Volume.
5. Zugang zu Mailpit und den Workflow importieren, dann veröffentlichen:
   ```bash
   docker compose exec n8n n8n import:credentials --input=/import/credentials.mailpit.json
   docker compose exec n8n n8n import:workflow --input=/import/bewerbung-bewerten.json
   docker compose exec n8n n8n publish:workflow --id=BewerbungBewerten
   ```
   Erst importieren, wenn n8n bereit ist (Schritt 3 und 4 abgeschlossen): Ein
   Import während der Einrichtung der Datenbank schlägt fehl.

   Ein importierter Workflow ist zunächst inaktiv. Erst `publish` schaltet den
   Webhook scharf; das dauert einige Sekunden.

   Alternative im Editor: Workflows → „Import from File“ → Datei wählen → „Publish“.
6. Prüfen:
   ```bash
   # Ohne Secret: 401
   curl -i -X POST http://localhost:5678/webhook/bewerbung-bewerten \
     -H 'content-type: application/json' -d '{}'
   ```
   Kommt 404, ist der Workflow noch nicht veröffentlicht.

## 2. Starten und stoppen

| Aktion | Befehl |
| --- | --- |
| Starten | `docker compose up -d --wait` |
| Stoppen (Daten bleiben erhalten) | `docker compose down` |
| Logs ansehen | `docker compose logs -f n8n` |
| Alles löschen, auch Owner-Konto und Workflows | `docker compose down -v` |

- n8n-Editor: <http://localhost:5678>
- E-Mails der Demo: <http://localhost:8025> (Mailpit). Keine E-Mail verlässt den Rechner.

Nach einer Änderung an der `.env` einmal `docker compose up -d` ausführen.

**Kurzbefehle aus dem Projektordner** (eine Ebene höher), sie führen dieselben
Befehle aus:

| Kurzbefehl | Entspricht |
| --- | --- |
| `npm run n8n:start` | `docker compose up -d --wait` |
| `npm run n8n:import` | Importe aus Abschnitt 1, Schritt 5, und der Import des Leadflow |
| `npm run n8n:stop` | `docker compose --profile tunnel down` |
| `npm run tunnel:start` | Abschnitt 3, Schritte 1 bis 4 in einem Befehl |
| `npm run tunnel:stop` | Abschnitt 3, Schritt 5 |
| `npm run n8n:server` | Editor und Mailpit des Live-Servers öffnen (siehe [Live-Betrieb](#live-betrieb-server-bei-hetzner)) |

## Live-Betrieb: Server bei Hetzner

Seit 17.12.2026 läuft das n8n der Live-Demo dauerhaft auf einem kleinen Server.
Die Demo hängt damit nicht mehr an einem laufenden Laptop.

| | |
| --- | --- |
| Anbieter | Hetzner Cloud, Projekt mit einem Server `n8n` |
| Server | Typ cx23 (2 vCPU, 4 GB RAM, 40 GB), Standort Nürnberg, Ubuntu 24.04, rund 6,50 € im Monat |
| Adresse | `https://n8n.ghassanabukhaled.com` (DNS-Eintrag `A` bei Cloudflare, „DNS only“), IP `46.225.39.34` |
| Firewall | Hetzner-Firewall `n8n-web`: nur Ports 22, 80, 443 |
| Login | `ssh root@46.225.39.34`, nur mit SSH-Schlüssel |
| Dateien auf dem Server | `/opt/n8n`: `docker-compose.yml` und `Caddyfile` (Vorlage: [`server/`](server/)), `.env`, `import/` (Workflow-Dateien) |
| Supabase | Secret `N8N_WEBHOOK_URL` = `https://n8n.ghassanabukhaled.com/webhook/bewerbung-bewerten` |

Aufbau: Caddy nimmt HTTPS an (Zertifikat von Let's Encrypt, erneuert sich selbst)
und lässt nur `POST /webhook/…` zu n8n durch. Alles andere bekommt 404. Editor
und Mailpit hören nur auf dem Server selbst (`127.0.0.1`).

**Editor öffnen** (im Projektordner):

```bash
npm run n8n:server
```

Dann <http://localhost:5679> (n8n) und <http://localhost:8026> (Mailpit) im
Browser öffnen. Das Terminal offen lassen, Ctrl+C beendet die Verbindung. Der
Befehl ist ein SSH-Tunnel: Er verbindet Port 5679 dieses Rechners mit Port 5678
des Servers. Die Ports weichen ab, damit das lokale n8n daneben laufen kann.

**Auf dem Server arbeiten:**

```bash
ssh root@46.225.39.34
cd /opt/n8n
docker compose ps                 # Status
docker compose logs -f n8n        # Logs
docker compose up -d --wait       # nach Änderung an .env oder docker-compose.yml
```

**Workflow aktualisieren:** Datei nach `/opt/n8n/import/` kopieren, dann
importieren und veröffentlichen, wie in Abschnitt 1, Schritt 5:

```bash
scp n8n/bewerbung-bewerten.json root@46.225.39.34:/opt/n8n/import/
ssh root@46.225.39.34 'cd /opt/n8n && docker compose exec -T n8n n8n import:workflow --input=/import/bewerbung-bewerten.json && docker compose exec -T n8n n8n publish:workflow --id=BewerbungBewerten'
```

Gut zu wissen:

- Die `.env` auf dem Server ist eine Kopie von `n8n/.env`, nur mit
  `N8N_WEBHOOK_URL=https://n8n.ghassanabukhaled.com/`.
- **`npm run tunnel:start` nicht mehr ausführen.** Der Befehl setzt
  `N8N_WEBHOOK_URL` bei Supabase auf eine Tunnel-Adresse, dann gehen die
  Bewerbungen wieder an den eigenen Rechner. Zurück zum Server mit
  `supabase secrets set N8N_WEBHOOK_URL=https://n8n.ghassanabukhaled.com/webhook/bewerbung-bewerten`.
- E-Mails fängt auch auf dem Server Mailpit ab. Für echten Versand einen
  SMTP-Zugang in n8n hinterlegen.
- n8n speichert in SQLite im Docker-Volume `n8n_data`. Es gibt noch kein Backup.
  Am einfachsten: Backups des Servers in der Hetzner-Konsole einschalten
  (kostet etwa 20 % des Serverpreises).
- Sicherheitsupdates spielt Ubuntu selbst ein (`unattended-upgrades`).

## 3. Tunnel: n8n für das gehostete Supabase erreichbar machen

> Seit dem Umzug auf den Server (siehe oben) nur noch für Tests ohne Server.

Das gehostete Supabase kann `localhost` nicht erreichen. Ein Cloudflare Quick
Tunnel gibt den Webhooks eine öffentliche Adresse, ohne Cloudflare-Konto.

Am schnellsten geht es im Projektordner mit `npm run tunnel:start`: Der Befehl
startet einen neuen Tunnel, setzt die Adresse als Secret `N8N_WEBHOOK_URL` bei
Supabase und prüft den Webhook von außen. Das Secret `N8N_WEBHOOK_SECRET` setzt
er nicht, das geschieht einmalig in Schritt 3. Die einzelnen Schritte von Hand:

1. Tunnel starten:
   ```bash
   docker compose --profile tunnel up -d
   ```
2. Adresse aus dem Log lesen:
   ```bash
   docker compose logs tunnel | grep trycloudflare.com
   ```
3. Adresse und Secret bei Supabase hinterlegen (im Projektordner):
   ```bash
   supabase secrets set \
     N8N_WEBHOOK_URL=https://<zufall>.trycloudflare.com/webhook/bewerbung-bewerten \
     N8N_WEBHOOK_SECRET=<derselbe Wert wie in n8n/.env>
   ```
4. Von außen prüfen:
   ```bash
   curl -i https://<zufall>.trycloudflare.com/                    # 404: Editor nicht erreichbar
   curl -i -X POST https://<zufall>.trycloudflare.com/webhook/bewerbung-bewerten \
     -H 'content-type: application/json' -d '{}'                  # 401: Secret fehlt
   ```
5. Nur den Tunnel stoppen (n8n läuft weiter):
   ```bash
   docker compose --profile tunnel stop tunnel webhook-proxy
   ```

Wichtig:

- **Die Adresse ändert sich bei jedem Start des Tunnels.** Danach Schritt 3
  wiederholen. Bis dahin zeigt das Cockpit „⏳ Bewertung ausstehend“, es geht
  keine Bewerbung verloren. Für eine feste Adresse braucht es einen benannten
  Cloudflare-Tunnel mit eigener Domain.
- Der Tunnel zeigt auf einen kleinen Proxy (`Caddyfile`), nicht direkt auf n8n.
  Von außen kommt nur `POST /webhook/…` durch. Editor, Login und API von n8n
  bleiben lokal.
- Der Rechner muss während der Demo laufen und online sein.
- Ausweichlösung ngrok: `ngrok http 5678`. Damit ist allerdings auch die
  Login-Seite von n8n öffentlich erreichbar.

## 4. Was der Workflow macht

```mermaid
flowchart LR
  A[Webhook] --> B{Secret gültig?}
  B -- nein --> X[401]
  B -- ja --> C[202 an Supabase]
  C --> D[Fachliche Angaben<br/>aus Supabase laden]
  D --> E[Daten normalisieren]
  E --> F[KI bewertet<br/>festes JSON-Schema]
  F --> G{Antwort gültig?}
  G -- nein, 1. Versuch --> F
  G -- nein, 2. Versuch --> Z[Status failed]
  G -- ja --> H[Bewertung in<br/>Supabase speichern]
  H --> I[E-Mail an Einrichtung]
  I --> J[Zeile in Airtable]
  D -. Fehler .-> Z
  F -. Fehler .-> Z
  H -. Fehler .-> Z
```

1. **Webhook:** Supabase sendet `{ event, application_id }` und das Secret im
   Header `X-Webhook-Secret`. Stimmt es nicht, endet der Aufruf mit 401.
2. **Daten laden:** nur fachliche Angaben und die Anforderungen der Stelle.
3. **KI:** Claude antwortet in einem festen JSON-Schema: `score` (0–100),
   `zusammenfassung` (2 Sätze), `staerken[]`, `offene_fragen[]`, `empfehlung`
   (einladen / prüfen / absagen).
4. **Prüfen:** Die Antwort wird geprüft (Typen, Wertebereich, Empfehlung passt
   zum Score). Ist sie ungültig, gibt es genau einen zweiten Versuch. Scheitert
   die Anfrage selbst (Zeitüberschreitung, Serverfehler), schickt n8n sie
   ebenfalls ein zweites Mal („Retry On Fail“ am Knoten), erst dann greift der
   Fehlerzweig.
5. **Speichern:** Score, Zusammenfassung, `scoring_status = done`, `scored_at`
   direkt in Supabase. Im Cockpit erscheint „✅ Von n8n bewertet“.
6. **E-Mail** an die Einrichtung und **Zeile in Airtable**. Die E-Mail geht auch
   nach „Erneut bewerten“ raus, dann mit dem Betreff „Bewerbung neu bewertet“.
   Scheitert einer dieser beiden Schritte, bleibt die gespeicherte Bewertung
   gültig.
7. **Fehlerzweig:** Jeder Fehler setzt `scoring_status = failed`. Im Cockpit
   steht „⚠️ Bewertung fehlgeschlagen“, die Ausführung ist in n8n rot markiert.

### KI-Modell und „temperature 0“

- Modell: `claude-opus-5-5` (Zeile `model` im Knoten „Prompt bauen“).
- Aktuelle Claude-Modelle nehmen den Parameter `temperature` nicht mehr an (die
  API antwortet mit Fehler 400). Für gleichbleibende Ergebnisse sorgen
  stattdessen: festes JSON-Schema, feste Kriterien und Score-Bereiche im Prompt,
  niedriger Denkaufwand (`effort: low`) und die Prüfung der Antwort.
- `fallbacks: "default"` ist aktiv: Lehnt ein Sicherheitsfilter die Anfrage ab,
  antwortet ein Ersatzmodell von Anthropic.

### Gleichbehandlung (AGG)

Der Prompt bewertet ausschließlich fachliche Kriterien der Stelle. Alter,
Geschlecht, Herkunft, Religion, Behinderung, sexuelle Identität und
Familienstand dürfen den Score nicht beeinflussen, auch wenn sie in der
Nachricht stehen. Die Bewertung ist eine Empfehlung; die Entscheidung trifft
ein Mensch.

## 5. Airtable (optional)

Ohne `AIRTABLE_TOKEN` überspringt der Workflow diesen Schritt.

1. In Airtable eine Base mit der Tabelle `Bewerbungen` anlegen, mit diesen Feldern:

   | Feld | Typ |
   | --- | --- |
   | `Bewerbungs-ID` | Single line text (erstes Feld) |
   | `Einrichtung` | Single line text |
   | `Stelle` | Single line text |
   | `Score` | Number |
   | `Empfehlung` | Single select mit den Optionen `Einladen`, `Prüfen`, `Absagen` |
   | `Eingang` | Date (mit Uhrzeit) |
   | `Bewertet am` | Date (mit Uhrzeit) |

2. Unter <https://airtable.com/create/tokens> ein Personal Access Token anlegen:
   Rechte `data.records:read` und `data.records:write`, Zugriff nur auf diese Base.
3. `AIRTABLE_TOKEN` und `AIRTABLE_BASE_ID` (beginnt mit `app…`, steht in der
   Adresse der Base) in die `.env` eintragen, dann `docker compose up -d`.

Die Tabelle enthält keine Namen und keine Kontaktdaten. Eine erneute Bewertung
aktualisiert die vorhandene Zeile.

## 6. Datenschutz in n8n

- Der Webhook-Aufruf enthält nur die ID der Bewerbung.
- n8n lädt keine Namen, Telefonnummern oder E-Mail-Adressen der Bewerber:innen.
  Die KI, die E-Mail und Airtable sehen diese Daten nie.
- Alle Geheimnisse stehen in der `.env` und werden im Workflow über `$env.NAME`
  gelesen. Die exportierte JSON-Datei enthält keine Schlüssel.
- n8n löscht Ausführungsdaten nach 7 Tagen und sendet keine Telemetrie.
- n8n ist nur von diesem Rechner aus erreichbar (`127.0.0.1`), der Tunnel lässt
  nur Webhooks durch.

## 7. Ohne API-Schlüssel testen

`mock-ki.mjs` ahmt die Claude-API nach. So lässt sich der ganze Ablauf ohne
Kosten testen, auch die Fehlerfälle.

```bash
# im Projektordner
node n8n/mock-ki.mjs ok        # oder: einmal-ungueltig | ungueltig | ablehnung | fehler
```

In `n8n/.env` dazu `ANTHROPIC_BASE_URL=http://host.docker.internal:8787` setzen
und `docker compose up -d` ausführen. Für die echte KI die Zeile wieder auf
`https://api.anthropic.com` stellen.

Die Regeln des Workflows (Datensparsamkeit, AGG-Hinweise im Prompt, Prüfung der
KI-Antwort) sind zusätzlich durch automatische Tests abgesichert:
`tests/n8n/*.test.ts`, Start mit `npm test`.

## 8. Fehlersuche

| Beobachtung | Ursache und Lösung |
| --- | --- |
| Webhook antwortet 404 | Workflow nicht veröffentlicht: `publish:workflow` ausführen, kurz warten. |
| Webhook antwortet 401 | Secret in Supabase und in `n8n/.env` stimmen nicht überein. |
| Cockpit zeigt dauerhaft „⏳ Bewertung ausstehend“ | Supabase erreicht n8n nicht: Tunnel läuft nicht oder die Adresse in `N8N_WEBHOOK_URL` ist veraltet. Danach im Cockpit „Erneut bewerten“. |
| Cockpit zeigt „⚠️ Bewertung fehlgeschlagen“ | In n8n unter „Executions“ die rote Ausführung öffnen. Häufig: API-Schlüssel fehlt oder ist ungültig. |
| Keine E-Mail in Mailpit | `import:credentials` wurde nicht ausgeführt. |

## 9. Bonus: Leadflow

Der Workflow liest `beispiel-stellenanzeigen.csv`, fasst die Anzeigen je
Arbeitgeber zusammen, lässt die KI jeden Arbeitgeber in einer eigenen Anfrage
einordnen und speichert das Ergebnis in der Tabelle `leads`. n8n schickt
höchstens 3 Anfragen auf einmal, im Abstand von 1 Sekunde. Ist eine Antwort
ungültig, wird nichts gespeichert. Im Cockpit sieht es die Agentur unter „Leads“
(Demo-Login `demo.agentur@example.com`).

1. Importieren:
   ```bash
   docker compose exec n8n n8n import:workflow --input=/import/leadflow.json
   ```
2. Einmal starten: im Editor den Workflow „Leadflow“ öffnen und auf
   „Execute workflow“ klicken. Jeder Lauf kostet eine KI-Anfrage je Arbeitgeber,
   mit der Beispiel-CSV also 9.
3. Optional den Zeitplan aktivieren (werktags 7 Uhr):
   ```bash
   docker compose exec n8n n8n publish:workflow --id=Leadflow
   ```

Mehrere Läufe erzeugen keine Dubletten: Gespeichert wird per Upsert auf
Arbeitgeber und Ort. Der Workflow verschickt nichts. Warum die Quelle eine
Beispieldatei ist, steht in der README im Hauptordner.

## 10. Prototyp: Kundendaten auslesen

Der Workflow liest aus einem ausgefüllten Fragebogen und dem Transkript eines
Onboarding-Gesprächs die Kundendaten für eine Stellenkampagne aus. Gestartet
wird er im Cockpit auf der Seite „Onboarding“, sichtbar nur für die
Agentur-Rolle. Beide Texte sind dort ein erfundenes Beispiel und schon
ausgefüllt.

Der Weg ist derselbe wie bei einer Bewerbung: Seite → Edge Function
`extract-customer-data` → Webhook dieses Workflows → geprüfte Daten als JSON
zurück → die Seite zeigt sie. Der Browser spricht nie direkt mit n8n. Die
Funktion prüft Anmeldung, Rolle und Rate-Limit (10 Läufe in 10 Minuten je
Benutzer). Gespeichert wird im Prototyp nichts.

1. Importieren und veröffentlichen (`npm run n8n:import` erledigt das mit):
   ```bash
   docker compose exec n8n n8n import:workflow --input=/import/kundendaten-auslesen.json
   docker compose exec n8n n8n publish:workflow --id=KundendatenAuslesen
   ```
2. Im Cockpit als Agentur anmelden, „Onboarding“ öffnen und auf „Kundendaten
   auslesen“ klicken. Nach etwa 15 Sekunden erscheint „Kundendaten zur
   Prüfung“. Jeder Lauf kostet eine KI-Anfrage.
3. Ohne Cockpit prüfen:
   ```bash
   curl -i -X POST http://localhost:5678/webhook/kundendaten-auslesen \
     -H 'content-type: application/json' -d '{}'                  # 401: Secret fehlt
   ```

Die Funktion braucht keine eigene Einstellung: Sie nimmt die Adresse aus
`N8N_WEBHOOK_URL` und ersetzt den letzten Teil durch `kundendaten-auslesen`.
Das Secret ist dasselbe. Nur wenn der Workflow auf einem anderen n8n läuft,
`N8N_CUSTOMER_DATA_WEBHOOK_URL` setzen.

Was der Workflow macht:

- Der Webhook verlangt das Secret. Ohne Secret antwortet er mit 401, bevor die
  KI gefragt wird.
- Die KI trägt zu jedem Feld nur Angaben ein, jede mit Wert, Quelle
  (Fragebogen oder Gespräch) und wörtlichem Zitat. Einen Platz für einen
  „endgültigen“ Wert gibt es im Schema nicht.
- Geprüft wird im Code, nicht durch die KI: das Format der Antwort, jedes Zitat
  (steht es wirklich im Text?), Widersprüche zwischen den Quellen und fehlende
  Pflichtfelder. Bei einem Widerspruch bleiben beide Werte stehen. Fehlt ein
  Pflichtfeld, schreibt der Code eine Rückfrage an den Kunden vor.
- Ist die Antwort ungültig, gibt es einen zweiten Versuch. Danach antwortet der
  Workflow mit 422 und „Manuell prüfen“ samt Grund, und der Lauf endet rot. Die
  Seite zeigt die Meldung. Zum Ausprobieren: `node n8n/mock-ki.mjs ungueltig`
  (Abschnitt 7).
- Die Antwort enthält die Felder, die offenen Punkte und beide Originaltexte.
  Wie das aussieht, entscheidet das Cockpit.

Was die Seite „Onboarding“ daraus macht:

- Zuerst stehen die offenen Punkte, bei einem Widerspruch beide Werte
  nebeneinander, jeder mit Quelle und Zitat.
- Ein Mensch klärt jeden offenen Punkt auf der Seite: einen der beiden Werte
  wählen, die Antwort des Kunden eintragen oder ein Zitat im Original nachlesen
  und bestätigen. Status und Vorschau ändern sich sofort. Das Feld trägt danach
  den Vermerk „Von Hand geklärt“.
- Ein Klick auf ein Zitat zeigt die Stelle im Originaltext daneben.
- Die Rückfrage an den Kunden baut eine feste Vorlage. Verschickt wird nichts.
- „Daraus entsteht“ füllt eine feste Textvorlage ohne KI. Ein offenes Feld
  erscheint dort als „noch offen“.
- Was vertraulich gesagt wurde, steht in einem eigenen Block. Die Vorlage kennt
  diese Angaben nicht.

Gut zu wissen:

- Lokal muss `N8N_WEBHOOK_SECRET` in `supabase/functions/.env` derselbe Wert
  sein wie in `n8n/.env`. Sonst antwortet der Workflow mit 401 und die Seite
  meldet „gerade nicht erreichbar“.
- Über den Tunnel kommen höchstens 16 KB je Aufruf durch (`Caddyfile`). Das
  reicht für das Beispiel (rund 2 KB), nicht für ein langes Transkript. Die
  Seite meldet dann, dass die Texte zu lang sind. Lokal gibt es diese Grenze
  nicht, dort gelten 20.000 Zeichen je Text.
- Die Entscheidungen auf der Seite gelten nur im offenen Fenster. Nach einem
  Neuladen ist die Seite wieder beim Formular.
- Die API lehnt ein zu großes Antwort-Schema ab („The compiled grammar is too
  large“). Deshalb ist die Angabe im Schema nur einmal je Art beschrieben
  (`$defs`). Gemessen am 09.12.2026: 24 Felder gehen, 28 nicht mehr.
- n8n behält jeden Lauf mit beiden Texten 7 Tage in seiner Liste (Abschnitt 6).
  Für echte Kundendaten wäre das vor dem Betrieb zu klären.
- Tests: `tests/n8n/kundendaten-auslesen.test.ts` (Workflow),
  `supabase/functions/extract-customer-data/handler.test.ts` (Funktion) und
  `src/lib/customer-data.test.ts` (Seite).

## Workflow ändern und neu exportieren

Im Editor ändern, veröffentlichen, dann exportieren:

```bash
docker compose exec n8n n8n export:workflow --id=BewerbungBewerten --pretty --output=/tmp/export.json
docker compose exec n8n cat /tmp/export.json > bewerbung-bewerten.json
```
