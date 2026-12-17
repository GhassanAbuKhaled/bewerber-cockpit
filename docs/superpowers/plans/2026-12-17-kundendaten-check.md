# Kundendaten-Check Implementation Plan (part 1 of 2)

> **Superseded on 2026-12-17 after Task 4.** The user wants one project with both tabs. The work continues in `2026-12-17-kampagnen-studio.md`; Tasks 1–4 below are done and carried over.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Cockpit's "Onboarding" page into its own public project `kundendaten-check`: no login, no backend, a recorded AI run, and a downloadable handover file.

**Architecture:** A single-page Vite + React app copied out of `bewerber-cockpit` at commit `bcbbfec`. "Kundendaten auslesen" replays the recorded n8n answer (`EXAMPLE_ANSWER`) after a short wait. Confirming builds a `Handover` object (format `kundendaten/v1`) that the visitor downloads as JSON. The real n8n workflow, its tests and a free mock AI ship in the repo for local runs.

**Tech Stack:** Vite 8, React 19, TypeScript 6, Tailwind 4, radix-ui, zod 4, Vitest 5, ESLint, Prettier, Playwright (screenshots only), GitHub Actions + Pages. No router, no react-query, no Supabase.

**Spec:** `docs/superpowers/specs/2026-12-17-onboarding-kampagne-als-eigene-projekte-design.md` (in `bewerber-cockpit`). Part 2, `2026-12-17-kampagnen-studio.md`, copies this plan's `src/lib/handover.ts` and its example file, so do this part first.

## Global Constraints

- Source is `~/Developer/bewerber-cockpit` at `bcbbfec`, read only. The Cockpit itself changes only in Task 7.
- New repo: `~/Developer/kundendaten-check`. Fresh git history. The first commit message names `bewerber-cockpit@bcbbfec`.
- Same tool versions as the Cockpit's `package.json`. Node 24, npm.
- UI text is German. Code comments are English, like the Cockpit's.
- The app makes no network request and has no login. Nothing in it can start a paid AI call.
- Never copy: `docs/interview/`, any `.env` (only `.env.example`), `n8n/credentials*.json`, the Cockpit's screenshots, `supabase/`.
- No employer names or product names in any tracked file (the scan in Task 6 enforces it).
- `grep -rni cockpit src index.html README.md` must find nothing by the end (n8n node names and their tests may keep the word).
- License: MIT.
- Creating the GitHub repo, pushing and turning on Pages happen only after the user says yes in that step.
- Every commit ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Phone width (390 px):** read-only texts, the review page and the download button all work without sideways scrolling. Checked by the 390 px browser step in Task 5.
2. **Leaving during the replay** (unmount, or a second click): there must be no state update after unmount and no second run. `replayExtraction` honours an `AbortSignal` (test in Task 3), and the button is disabled while it runs.
3. **Empty or whitespace-only name:** `bestaetigt.von` becomes `Demo`, never `""` (test in Task 3).
4. **Umlauts and symbols in the facility name:** the file name stays ASCII-safe (test in Task 3).
5. **`localStorage` blocked** (Safari private mode, storage disabled): reading or saving the name must not crash the page (test in Task 3).

---

### Task 1: Scaffold the repo

**Files:**
- Create in `~/Developer/kundendaten-check`: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `.gitignore`, `index.html`, `public/favicon.svg`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/components/ui/{button,input,textarea}.tsx`, `LICENSE`, `.claude/settings.local.json`

**Interfaces:**
- Produces: the `@/` path alias pointing to `src/`, the scripts `dev`, `build`, `lint`, `typecheck`, `test`, `check`, `format`, and the Kasack tokens from `src/index.css`.

- [ ] **Step 1: Copy the tooling files and trim them.**
  - `package.json`: name `kundendaten-check`. Dependencies are only what the closure needs: `react`, `react-dom`, `radix-ui`, `class-variance-authority`, `cn`, `lucide-react`, `motion`, `sonner`, `zod`, `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `shadcn` (for its CSS), and the fonts `@fontsource-variable/atkinson-hyperlegible-next` and `@fontsource-variable/hedvig-letters-serif`. Dev dependencies are the Cockpit's minus `@supabase/server`, `pg` and `@types/pg`. Versions are exactly the Cockpit's.
  - Scripts: the Cockpit's `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:watch`, `check` and `format`.
  - `vite.config.ts`: `base: process.env.VITE_BASE ?? '/kundendaten-check/'`, one input (`index.html`), alias `@` only.
  - `vitest.config.ts`: include `src/**/*.test.ts` and `tests/n8n/**/*.test.ts`.
  - tsconfig: `tsconfig.app.json` and `tsconfig.node.json` from the Cockpit, without the `@shared` paths and without the `functions` reference. Add `"resolveJsonModule": true` to the app config.
  - `.prettierignore`: keep the `n8n/*.json` and `*.md` lines.
  - `.gitignore`: the Cockpit's, minus the Supabase lines.
  - `index.html`: title `Kundendaten-Check (Demo)`, a matching description, `noindex`, no Supabase preconnect.
  - `src/index.css`: copied whole.
- [ ] **Step 2: Write `src/main.tsx` and a placeholder `src/App.tsx`.** `main.tsx` renders `<App />` inside `StrictMode` and `MotionConfig reducedMotion="user"`, with no QueryClient and no AuthProvider. The placeholder `App` shows an `<h1>` with "Kundendaten-Check".
- [ ] **Step 3: Write `LICENSE`.** Use the MIT text with `Copyright (c) 2026 <output of git config user.name>`.
- [ ] **Step 4: Add the name guard.** Copy the name-blocking `PreToolUse` hook entry from `~/Developer/bewerber-cockpit/.claude/settings.local.json` into `.claude/settings.local.json`. Check that `.gitignore` covers that file.
- [ ] **Step 5: Install and check.**
  Run: `npm install && npm run lint && npm run typecheck && npm run build`
  Expected: all pass, and `dist/index.html` exists.
- [ ] **Step 6: Commit.**
  ```bash
  git init -b main && git add -A
  git commit -m "chore: scaffold kundendaten-check from bewerber-cockpit@bcbbfec"
  ```

### Task 2: Domain code and its tests

**Files:**
- Create: `src/lib/customer-data-schema.ts` (from `supabase/functions/_shared/customer-data.ts`), `src/lib/customer-data.ts` + `.test.ts`, `src/lib/customer-data.fixture.ts`, `src/lib/onboarding-example.ts`, `src/lib/participants.ts`, `src/lib/status-tone.ts`

**Interfaces:**
- Produces:
  - `customerDataSchema`, `CustomerData`, `Field`, `Entry`, `Source`, `SOURCES` from `@/lib/customer-data-schema`.
  - `Decisions`, `Decision`, `reviewOf(data, decisions)` (its result has `.ready` and `.openCount`), `buildPreview` and the rest from `@/lib/customer-data`.
  - `EXAMPLE_ANSWER: CustomerData`, plus two new exports in the fixture file:
    - `EXAMPLE_DECISIONS: Decisions`, moved from the Cockpit's `lib/campaign/example.ts` with the same value: `{ gehalt_von: { wert: '3.800 €', art: 'gewaehlt' }, stelle_schichtmodell: { wert: 'Früh- und Spätdienst', art: 'eingetragen' } }`.
    - `EXAMPLE_AI_REPLY: Record<string, Array<{ wert: string | number; quelle: Source; zitat: string }>>`, the raw AI answer derived from `EXAMPLE_ANSWER`, built the way the Cockpit test's `recorded` constant builds it.
  - `EXAMPLE_FRAGEBOGEN` and `EXAMPLE_TRANSKRIPT`.

- [ ] **Step 1: Copy the files and rewire imports.** `@shared/customer-data.ts` becomes `@/lib/customer-data-schema`. Every import in the fixture is a relative `import type` (`./customer-data-schema.ts`, `./customer-data.ts`), so `node` can load it without the alias. `n8n/mock-ki.mjs` and the scripts rely on this.
- [ ] **Step 2: Add the two fixture exports and a test for them** in `src/lib/customer-data.test.ts`:
  ```ts
  it('clears both open points of the example with EXAMPLE_DECISIONS', () => {
    expect(reviewOf(EXAMPLE_ANSWER, {}).openCount).toBe(2)
    expect(reviewOf(EXAMPLE_ANSWER, EXAMPLE_DECISIONS).ready).toBe(true)
  })
  it('derives the raw AI reply from the recorded answer, field by field', () => {
    expect(Object.keys(EXAMPLE_AI_REPLY)).toEqual(EXAMPLE_ANSWER.felder.map((f) => f.key))
    expect(EXAMPLE_AI_REPLY.einrichtung_name).toEqual([
      { wert: 'Haus Kranichwiese', quelle: 'Fragebogen', zitat: 'Name der Einrichtung: Haus Kranichwiese' },
    ])
  })
  ```
- [ ] **Step 3: Run the tests.**
  Run: `npm test`
  Expected: PASS, including every test copied from the Cockpit's `customer-data.test.ts`.
- [ ] **Step 4: Commit.** Message: `feat: customer data model, recorded example and its review logic`.

### Task 3: Replay, handover file and demo name (logic, test first)

**Files:**
- Create: `src/lib/replay.ts`, `src/lib/handover.ts`, `src/lib/demo-name.ts`, `src/lib/download.ts`, `public/beispiel-kundendaten.json` (written by the snapshot test)
- Test: `src/lib/replay.test.ts`, `src/lib/handover.test.ts`, `src/lib/demo-name.test.ts`

**Interfaces:**
- Consumes: `EXAMPLE_ANSWER`, `EXAMPLE_DECISIONS`, `customerDataSchema`, `reviewOf`, `Decisions` (Task 2).
- Produces:
  - `RECORDED_RUN_MS = 5000`, and `replayExtraction(signal?: AbortSignal, delayMs = RECORDED_RUN_MS): Promise<CustomerData>`.
  - `HANDOVER_FORMAT = 'kundendaten/v1'`.
  - `interface Handover { format: 'kundendaten/v1'; daten: CustomerData; entscheidungen: Decisions; bestaetigt: { von: string; am: string } }`.
  - `handoverSchema` (zod).
  - `createHandover(daten: CustomerData, entscheidungen: Decisions, von: string, now = new Date()): Handover`.
  - `handoverFileName(h: Handover): string`.
  - `MAX_HANDOVER_CHARS = 1_000_000`.
  - `parseHandover(text: string): { ok: true; handover: Handover } | { ok: false; message: string }`.
  - `DEFAULT_NAME = 'Demo'`, `NAME_MAX = 60`, `NAME_KEY = 'kundendaten-check.name'`.
  - `nameOrDemo(value: string | null | undefined): string`.
  - `readName(storage: Pick<Storage, 'getItem'> | undefined): string`.
  - `useDemoName(): [string, (value: string) => void]`.
  - `downloadJson(fileName: string, value: unknown): void`.

  `src/lib/handover.ts` must not import anything from `@/` except `customer-data-schema` and `customer-data`. Part 2 copies it byte for byte.

- [ ] **Step 1: Write the failing tests.**
  ```ts
  // replay.test.ts (vi.useFakeTimers())
  it('answers with the recorded answer after the recorded run time, not before')
  //   advance 4999 ms -> still pending; advance 1 ms more -> resolves toEqual(EXAMPLE_ANSWER)
  it('stops when the visitor leaves: an aborted signal rejects with an AbortError')
  //   controller.abort() -> rejects with { name: 'AbortError' }

  // handover.test.ts
  const AM = new Date('2026-12-10T09:30:00Z')
  const example = createHandover(EXAMPLE_ANSWER, EXAMPLE_DECISIONS, 'Demo', AM)
  it('writes the example file that Kampagnen-Studio loads', async () => {
    await expect(JSON.stringify(example, null, 2) + '\n').toMatchFileSnapshot('../../public/beispiel-kundendaten.json')
  })
  it('names the file after the facility and the day of confirmation', () =>
    expect(handoverFileName(example)).toBe('kundendaten-haus-kranichwiese-2026-12-10.json'))
  it('keeps the file name ASCII-safe', () => {
    // a copy of example with einrichtung_name's first angabe set to 'Pflegeheim Größe & Söhne'
    expect(handoverFileName(withName('Pflegeheim Größe & Söhne'))).toBe('kundendaten-pflegeheim-groesse-soehne-2026-12-10.json')
  })
  it('reads back what it writes', () =>
    expect(parseHandover(JSON.stringify(example))).toEqual({ ok: true, handover: example }))
  it.each([
    ['not JSON', '{kaputt', 'Die Datei ist kein gültiges JSON.'],
    ['another format', JSON.stringify({ ...example, format: 'x/v9' }), 'Das ist keine Kundendaten-Datei aus dem Kundendaten-Check (Format „kundendaten/v1“ fehlt).'],
    ['broken data', JSON.stringify({ ...example, daten: { felder: [] } }), 'Die Kundendaten in der Datei sind unvollständig oder beschädigt.'],
    ['open points', JSON.stringify(createHandover(EXAMPLE_ANSWER, {}, 'Demo', AM)), 'In den Kundendaten sind noch 2 Punkte offen. Bitte zuerst im Kundendaten-Check klären.'],
    ['too large', 'x'.repeat(MAX_HANDOVER_CHARS + 1), 'Die Datei ist zu groß. Eine Kundendaten-Datei hat höchstens 1 MB.'],
  ])('refuses %s with a clear message', (_, text, message) => expect(parseHandover(text)).toEqual({ ok: false, message }))
  // With exactly one open point the message reads "ist noch 1 Punkt offen".

  // demo-name.test.ts
  it('uses "Demo" for an empty or blank name', () => { expect(nameOrDemo('')).toBe('Demo'); expect(nameOrDemo('   ')).toBe('Demo'); expect(nameOrDemo(null)).toBe('Demo') })
  it('trims the name and cuts it at 60 characters', () => { expect(nameOrDemo('  Alex ')).toBe('Alex'); expect(nameOrDemo('x'.repeat(80))).toHaveLength(60) })
  it('reads nothing, without crashing, when storage is blocked', () =>
    expect(readName({ getItem: () => { throw new Error('SecurityError') } })).toBe(''))
  ```
- [ ] **Step 2: Run the tests and watch them fail.**
  Run: `npm test`
  Expected: FAIL, because the modules do not exist yet.
- [ ] **Step 3: Implement the four modules.**
  - `handoverFileName`: the facility name comes from the decision for `einrichtung_name` if there is one, otherwise from its first `angaben[].anzeige`, otherwise `kunde`. Slug it the way `scripts/creatives.mjs` does (ä→ae, ö→oe, ü→ue, ß→ss, anything else non-alphanumeric → `-`, no `-` at either end), then add the date `bestaetigt.am.slice(0, 10)`.
  - `parseHandover`: check in this order: size, JSON, format tag, `handoverSchema`, `reviewOf(...).ready`. `bestaetigt.am` is `z.iso.datetime()`, `bestaetigt.von` is a trimmed non-empty string, and each `entscheidungen` value is `{ wert: string, art: 'gewaehlt' | 'eingetragen' | 'geprueft' }`.
  - `useDemoName`: `useState(() => readName(globalThis.localStorage))`. The setter stores the value inside try/catch.
  - `downloadJson`: a Blob of `JSON.stringify(value, null, 2)`, an object URL, a temporary `<a download>`, then revoke the URL.
- [ ] **Step 4: Run the tests until they pass.** The first run writes `public/beispiel-kundendaten.json`. Check that the file starts with `"format": "kundendaten/v1"`.
  Run: `npm test`
  Expected: PASS
- [ ] **Step 5: Commit.** Include `public/beispiel-kundendaten.json`. Message: `feat: recorded run, handover file kundendaten/v1 and demo name`.

### Task 4: The n8n workflow, its tests and a free mock AI

**Files:**
- Create: `n8n/kundendaten-auslesen.json`, `n8n/mock-ki.mjs`, `n8n/docker-compose.yml`, `n8n/.env.example`, `tests/n8n/workflow-file.ts`, `tests/n8n/kundendaten-auslesen.test.ts`, `tests/n8n/mock-ki.test.ts`, `scripts/lauf.mjs`

**Interfaces:**
- Consumes: `EXAMPLE_ANSWER`, `EXAMPLE_AI_REPLY`, `EXAMPLE_FRAGEBOGEN`, `EXAMPLE_TRANSKRIPT` (Task 2).
- Produces: `antwort(anfrage: unknown, modus: string, aufruf: number): [status: number, body: unknown]`, exported from `n8n/mock-ki.mjs`. The server only starts when the file is run directly (`import.meta.main`).

- [ ] **Step 1: Copy the workflow and change only the notes.** Copy `n8n/kundendaten-auslesen.json`. Reword the sticky notes that mention the Cockpit or the Supabase function. The new wording says that the page is the Kundendaten-Check and that, in production, a server function with login and a rate limit sits between page and webhook. Node names, code and connections stay byte for byte the same.
- [ ] **Step 2: Copy the tests and drop the Cockpit dependencies.**
  - Copy `tests/n8n/workflow-file.ts` and `kundendaten-auslesen.test.ts`. Imports point to `../../src/lib/...`.
  - Replace the two comparisons with `bewerbung-bewerten.json` with direct assertions:
    - the secret check contains `x-webhook-secret` and `$env.N8N_WEBHOOK_SECRET`;
    - the AI node's URL is `={{ $env.ANTHROPIC_BASE_URL }}/v1/messages`, and its key header reads `$env.ANTHROPIC_API_KEY`.
  - `recorded` becomes `EXAMPLE_AI_REPLY`.
  - Add this test:
    ```ts
    it('talks about this project in its notes, not about the Cockpit or Supabase', () => {
      const notes = nodes.filter((n) => n.type.includes('stickyNote')).map((n) => n.parameters.content ?? '')
      expect(notes.join('\n')).not.toMatch(/cockpit|supabase/i)
    })
    ```
- [ ] **Step 3: Write the failing mock test** in `tests/n8n/mock-ki.test.ts`:
  ```ts
  it('answers the workflow with the recorded AI reply in mode "ok"', () => {
    const [status, body] = antwort({}, 'ok', 1)
    expect(status).toBe(200)
    expect(JSON.parse(body.content[0].text)).toEqual(EXAMPLE_AI_REPLY)
  })
  it('passes the workflow format check with that reply')  // run 'KI-Antwort prüfen' on it, as the copied test does with aiAnswer()
  it.each(['einmal-ungueltig', 'ungueltig', 'ablehnung', 'fehler'])('keeps the error mode %s', ...)  // same answers as the Cockpit's mock
  ```
- [ ] **Step 4: Write `n8n/mock-ki.mjs`.** Start from the Cockpit's mock. Remove the applicant and Leadflow answers. Mode `ok` answers with `EXAMPLE_AI_REPLY`, imported from `../src/lib/customer-data.fixture.ts`; Node 24 reads TypeScript.
- [ ] **Step 5: Write the minimal compose file and `.env.example`.** Use only the `n8n` service from the Cockpit's compose file: same image and version, same privacy settings, port `127.0.0.1:5678`, the `./:/import:ro` volume and `host.docker.internal`. Its environment holds only `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SECRET`, `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` and `N8N_BLOCK_ENV_ACCESS_IN_NODE: 'false'`. No Mailpit, no tunnel, no Supabase, no Airtable.
- [ ] **Step 6: Write `scripts/lauf.mjs`.** Usage: `node scripts/lauf.mjs [fragebogen.txt transkript.txt]`. Without arguments it sends the example texts. It reads `N8N_WEBHOOK_SECRET` from `n8n/.env`, POSTs to `http://localhost:5678/webhook/kundendaten-auslesen` with `x-webhook-secret`, and prints the fields, their status and the open points. Add the npm scripts `n8n:start`, `n8n:import` (import + `publish:workflow --id=KundendatenAuslesen`), `n8n:stop`, `n8n:mock-ki` and `n8n:lauf`.
- [ ] **Step 7: Run the tests.**
  Run: `npm test`
  Expected: PASS. No network and no Docker are needed.
- [ ] **Step 8: Commit.** Message: `feat(n8n): workflow "Kundendaten auslesen" with tests and a free mock AI`.

### Task 5: The page

**Files:**
- Create: `src/components/app-shell.tsx`, `src/components/handover-panel.tsx`, `src/lib/links.ts`; copy `src/components/{customer-data-review,run-log,field-band,empty-state}.tsx`
- Modify: `src/App.tsx` (the Onboarding page, adapted from `src/pages/onboarding-page.tsx`), `src/components/customer-data-review.tsx`

**Interfaces:**
- Consumes: Task 3 (`replayExtraction`, `createHandover`, `handoverFileName`, `downloadJson`, `useDemoName`, `nameOrDemo`) and Task 2.
- Produces:
  - `STUDIO_URL = 'https://ghassanabukhaled.github.io/kampagnen-studio/'` and `REPO_URL = 'https://github.com/ghassanabukhaled/kundendaten-check'` in `src/lib/links.ts`.
  - `AppShell({ name, onNameChange, children })`.
  - `HandoverPanel({ handover, onBack })`.

- [ ] **Step 1: Build the app shell.** The header is petrol, like the Cockpit's. It holds:
  - the wordmark "Kundendaten-Check" in the display font;
  - a honey pill "Demo – fiktive Daten";
  - a labelled input "Ihr Name" (placeholder `Demo`, `maxLength={60}`);
  - a link "Code auf GitHub" (`REPO_URL`).

  Below the header comes `main` with the same width as the Cockpit, then the `Toaster`.
- [ ] **Step 2: Adapt the page in `App.tsx`.** Start from `onboarding-page.tsx`.
  - Remove auth, profile, navigation and `FunctionCallError`.
  - Page states: `form` → `running` → `review` → `confirmed`.
  - The texts are `readOnly`. Under them goes this note: „Die Demo spielt einen echten Lauf des n8n-Workflows ab, aufgezeichnet mit genau diesen Texten. Deshalb lassen sich die Texte hier nicht ändern. Eigene Texte: Workflow lokal starten (siehe README).“
  - Beside the button goes a label „Aufgezeichneter Lauf“. The hint text becomes „Dauert etwa 5 Sekunden. Es wird keine KI gefragt.“
  - The button is disabled while the run is going. `RunLog` shows during `running`.
  - The replay is aborted on unmount.
  - The review's `action` becomes „Neu starten“, back to `form`, and gets a new `key`.
- [ ] **Step 3: Change the review's confirm button.** The label becomes „Kundendaten bestätigen“ with a `CheckIcon`. `onConfirm(decisions)` builds `createHandover(data, decisions, nameOrDemo(name))` and switches to `confirmed`.
- [ ] **Step 4: Build `HandoverPanel`.** It contains:
  - the heading „Kundendaten bestätigt“;
  - Einrichtung, Stelle, and „bestätigt von {von} am {date}“;
  - the primary button „Kundendaten herunterladen (JSON)“, which calls `downloadJson(handoverFileName(h), h)`;
  - the link „Im Kampagnen-Studio weitermachen“ (`STUDIO_URL`, new tab), with the hint „Dort „Kundendaten laden“ wählen und die Datei hochladen.“;
  - the button „Zurück zur Prüfung“.
- [ ] **Step 5: Check the code.**
  Run: `npm run check && npm run build && grep -rni cockpit src index.html`
  Expected: checks pass and grep prints nothing.
- [ ] **Step 6: Check in the browser** (`npm run dev`, then `http://localhost:5173/kundendaten-check/`) at 1440 px and at 390 px:
  - the run strip runs for about 5 s;
  - two open points show;
  - clearing them makes „Kundendaten bestätigen“ active;
  - the download gives `kundendaten-haus-kranichwiese-<today>.json`, whose content passes `parseHandover`;
  - the name typed in the header shows in the panel, and a blank name gives „Demo“;
  - nothing scrolls sideways at 390 px.
- [ ] **Step 7: Commit.** Message: `feat: Kundendaten-Check page without login, with download of the confirmed data`.

### Task 6: README, screenshots, CI, then publish

**Files:**
- Create: `README.md`, `scripts/screenshots.mjs`, `docs/screenshots/{offen,bereit}.png`, `.github/workflows/deploy.yml`

- [ ] **Step 1: Write the screenshots script.** Adapt the Onboarding part of the Cockpit's `scripts/screenshots.mjs`: no Supabase, it waits for the replay, and takes the open-points view and the cleared view at 1440 × 900. Run it against `npm run dev` and look at both PNGs.
- [ ] **Step 2: Write the README in German.** Sections, in this order:
  - pitch;
  - live link `https://ghassanabukhaled.github.io/kundendaten-check/`;
  - the two screenshots;
  - „Was es zeigt“ (the five steps and the rules, adapted from the Cockpit README section „Prototyp: Kundendaten auslesen“);
  - „Aufbau“ (aufgezeichneter Lauf, n8n workflow, checks in code, the handover file `kundendaten/v1` with a link to `public/beispiel-kundendaten.json`);
  - „Lokal starten“ (`npm install`, `npm run dev`, then the n8n run: `.env`, mock AI or your own Anthropic key, `n8n:start`, `n8n:import`, `n8n:lauf`, own texts as files);
  - „Grenzen“ (fiktive Daten, recorded run, nothing stored except the name in the browser);
  - „Weitere Projekte“ (Kampagnen-Studio, Bewerber-Cockpit);
  - „Lizenz: MIT“.
- [ ] **Step 3: Write the CI workflow.** Copy the Cockpit's `deploy.yml` with only the jobs `check`, `build` (`VITE_BASE: /${{ github.event.repository.name }}/`, no Supabase vars, no config check) and `deploy`.
- [ ] **Step 4: Scan before the first push.**
  Run:
  ```bash
  git ls-files -z | xargs -0 grep -nIi -e '<hook word>' -e '<employer name>'
  git ls-files | grep -E '(^|/)\.env$|credentials'
  git ls-files -z | xargs -0 grep -nIE 'sk-ant-[A-Za-z0-9]|sb_secret_[A-Za-z0-9_-]{16,}'
  ```
  Take the hook word from the Cockpit's `.claude/settings.local.json`. Take the employer name from the file names under the Cockpit's `docs/interview/`. Don't write either word into any tracked file.
  Expected: no output from any of the three.
- [ ] **Step 5: Commit.** Message: `docs: README, screenshots and CI for GitHub Pages`.
- [ ] **Step 6: Ask the user.** In a paragraph of its own: "Shall I create the public GitHub repo kundendaten-check, push main and turn on GitHub Pages?" Stop until they say yes.
- [ ] **Step 7: Publish.**
  ```bash
  gh repo create kundendaten-check --public --source . --push --description "Kundendaten aus Fragebogen und Gespräch, geprüft statt geraten (Demo)"
  gh api -X POST repos/{owner}/kundendaten-check/pages -f build_type=workflow
  gh run watch
  ```
  Expected: the run finishes green.
- [ ] **Step 8: Check the live link in the browser** at 1440 px and 390 px, with the same checks as Task 5, Step 6.

### Task 7: Link from the Cockpit

**Files:**
- Modify: `~/Developer/bewerber-cockpit/README.md`, the section „Prototyp: Kundendaten auslesen“

- [ ] **Step 1: Add the link.** Under the section heading add: `Auch als eigenes Projekt, ohne Anmeldung: [Kundendaten-Check](https://github.com/ghassanabukhaled/kundendaten-check) · [Live](https://ghassanabukhaled.github.io/kundendaten-check/)`
- [ ] **Step 2: Commit in the Cockpit.** Message: `docs: link the Kundendaten-Check project`. Do not push: a push to the Cockpit's `main` also deploys its Edge Functions, so ask the user first.
