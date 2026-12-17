# Kampagnen-Studio Implementation Plan (one project, both tabs)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish `~/Developer/kampagnen-studio` as one public project with the tabs Onboarding and Kampagne, the landing page and the creatives, without login, backend or cost.

**Architecture:** The repo started as `kundendaten-check` (plan `2026-12-17-kundendaten-check.md`, Tasks 1–4 done: scaffold, customer data, recorded run, n8n workflow; Task 5 page work uncommitted). This plan renames it, drops the file handover, adds the campaign code from the Cockpit and wires both tabs with hash routing, as in the Cockpit.

**Tech Stack:** Vite 8, React 19, TypeScript 6, Tailwind 4, react-router 8 (HashRouter), radix-ui, motion, zod 4, Vitest 5, Playwright (creatives export, screenshots, 390 px check), GitHub Actions + Pages.

**Spec:** `docs/superpowers/specs/2026-12-17-onboarding-kampagne-als-eigene-projekte-design.md` (changed 2026-12-17 to one project).

## Global Constraints

- Source `~/Developer/bewerber-cockpit` at `bcbbfec`, read only; the Cockpit changes only in Task 5.
- Same tool versions as the Cockpit. UI text German, code comments English.
- No network request from the app, no login, nothing that can start a paid AI call.
- Never copy `docs/interview/`, `.env` files, credentials, Cockpit screenshots, `supabase/`.
- No employer or product names in tracked files. `grep -rni cockpit src index.html landingpage.html README.md` finds nothing at the end (n8n node names and their tests may keep it).
- Storage keys: `kampagnen-studio.kampagnen.v1`, `kampagnen-studio.name`. Base path `/kampagnen-studio/`.
- GitHub repo, push and Pages only after the user's yes in that step. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Phone width 390 px:** header with tabs and name field, Onboarding, review, Kampagne tabs and landing page work without sideways scrolling (Playwright check in Task 3).
2. **Leaving during the replay:** no update after unmount, no second run (abort test exists; button disabled while running).
3. **Blank name:** campaign records „Demo" as who confirmed and who approved (`nameOrDemo` tests exist; browser step in Task 3).
4. **Old link `#/kampagne/<id>` in a fresh browser:** shows „Noch keine Kampagne" with both ways forward, not a blank page (browser step in Task 3).
5. **Landing page in its own tab** reads the record under the new key; a test application sent there shows under Freigabe (browser step in Task 3).

---

### Task 1: Rename, drop the file handover

**Files:**
- Modify: `package.json` (name), `vite.config.ts` (base), `index.html` (title, description), `src/lib/demo-name.ts` (`NAME_KEY`), `src/lib/links.ts`, `n8n/kundendaten-auslesen.json` (notes only), `.prettierignore`
- Delete: `src/lib/handover.ts`, `src/lib/handover.test.ts`, `src/lib/download.ts`, `src/components/handover-panel.tsx`, `public/beispiel-kundendaten.json`

- [ ] **Step 1:** Rename everything to `kampagnen-studio` / „Kampagnen-Studio". `links.ts` keeps only `REPO_URL = 'https://github.com/ghassanabukhaled/kampagnen-studio'`. The workflow notes name the page as „Tab „Onboarding“ im Kampagnen-Studio"; node logic stays byte for byte (check as in the earlier Task 4).
- [ ] **Step 2:** Delete the handover files and the `.prettierignore` line for the example file. Update `demo-name.test.ts` for the new key.
- [ ] **Step 3:** Run: `npm test && npx tsc -b && npx eslint .` — Expected: pass (the page files from the old Task 5 may still reference the deleted files; they are rewired in Task 3, so exclude nothing: fix the imports to compile, or stage only the files of this task).
- [ ] **Step 4:** Commit: `chore: one project: rename to kampagnen-studio, drop the file handover`.

### Task 2: Campaign code and its tests

**Files:**
- Copy from the Cockpit: `src/lib/campaign/*` (with tests)
- Modify: `src/lib/campaign/store.ts` (key), `src/lib/campaign/example.ts`

**Interfaces:**
- Produces (unchanged from the Cockpit): `createCampaign(data, decisions, von, now?, id?)`, `Kampagne`, `STATUS_TEXT`, `withTestApplication`, `saveCampaign`, `getCampaign`, `latestCampaign`, `updateCampaign`, `useCampaign(id?)`, `exampleCampaign()`, `EXAMPLE_ID`, `landingUrl(id, hash?)`, content/approval/meta functions.

- [ ] **Step 1:** Copy; `@shared/customer-data.ts` → `@/lib/customer-data-schema`; `type Decisions` from `@/lib/customer-data-schema` where it came from `@/lib/customer-data` only as a type is fine either way. `example.ts` imports `EXAMPLE_DECISIONS` from the fixture and passes `'Demo'`. `store.ts` key `kampagnen-studio.kampagnen.v1`. Comments say "Studio" instead of "Cockpit".
- [ ] **Step 2:** Run: `npm test` — Expected: PASS with every copied campaign test.
- [ ] **Step 3:** Commit: `feat: campaign record, content, checks and approval`.

### Task 3: Shell with tabs, both pages, landing page, creatives

**Files:**
- Copy from the Cockpit: `src/components/campaign/*`, `src/components/phone-frame.tsx`, `src/components/ui/checkbox.tsx`, `src/pages/campaign-page.tsx`, `src/pages/creative-render-page.tsx`, `src/landing/*`, `landingpage.html`, `public/kranich.svg`, `scripts/creatives.mjs`, `docs/creatives/*.png`
- Modify: `src/App.tsx`, `src/main.tsx`, `src/components/app-shell.tsx`, `src/pages/check-page.tsx` → `src/pages/onboarding-page.tsx`, `src/pages/review-stage.tsx`, `src/components/customer-data-review.tsx`, `package.json`, `vite.config.ts`

**Interfaces:**
- Consumes: Task 2; `useDemoName`, `nameOrDemo`, `replayExtraction`.
- Produces: routes `/` → `/onboarding`, `/onboarding`, `/kampagne`, `/kampagne/:id`, `/creative/:angle/:format` (outside the shell); the shell passes `{ name }` to pages with `Outlet` context.

- [ ] **Step 1:** Dependencies `react-router`, `@fontsource-variable/besley`, `@fontsource-variable/figtree` at the Cockpit's versions; Vite inputs `main` and `landingpage`.
- [ ] **Step 2:** Shell: honey strip, header with wordmark, `NavLink` tabs „Onboarding" and „Kampagne" (Cockpit `navClass` style), name field, „Code auf GitHub". On phones the tabs get their own row, as in the Cockpit.
- [ ] **Step 3:** Onboarding: review confirm button back to „Landingpage & Creatives erzeugen" (`WandSparklesIcon`). `onConfirm` → `createCampaign(data, decisions, nameOrDemo(name))`, `saveCampaign`, `navigate('/kampagne/' + id, { state: { neu: true } })`.
- [ ] **Step 4:** Kampagne: Cockpit page without auth and profile; `von = nameOrDemo(name)`; `NoCampaign` keeps „Zum Onboarding" and „Mit Beispieldaten öffnen" with the Cockpit's text minus "n8n" wording that no longer fits. Landing page text for a missing campaign: „In diesem Browser gibt es diese Kampagne nicht. Sie entsteht im Kampagnen-Studio unter „Onboarding“ oder mit den Beispieldaten." `creatives.mjs`: base `http://localhost:5173/kampagnen-studio/`, new key.
- [ ] **Step 5:** Run: `npm run check && npm run build && grep -rni cockpit src index.html landingpage.html` — Expected: pass, grep prints nothing; landing chunk has no zod (`grep -l ZodError dist/assets/landingpage-*.js` prints nothing).
- [ ] **Step 6:** Browser, 1440 px (Chrome) and 390 px (Playwright): Onboarding run → clear both points → „Landingpage & Creatives erzeugen" opens Kampagne with a toast; three tabs work; landing page in its own tab, test application shows under Freigabe; approval records the header name (blank → „Demo"); `#/kampagne/gibtsnicht` shows „Noch keine Kampagne"; no sideways scrolling at 390 px; no page errors. Then `node scripts/creatives.mjs` gives nine PNGs.
- [ ] **Step 7:** Commit: `feat: Kampagnen-Studio with the tabs Onboarding and Kampagne`.

### Task 4: README, screenshots, CI, then publish

- [ ] **Step 1:** `scripts/screenshots.mjs`: Onboarding open points and ready (1440 × 900), the three Kampagne tabs (1440 × 900), landing page on a phone (390 × 844). Look at every PNG.
- [ ] **Step 2:** README (German): pitch, live link `https://ghassanabukhaled.github.io/kampagnen-studio/`, screenshots, „Was es zeigt" (Onboarding steps and rules, then landing page, creatives, approval, adapted from the two Cockpit README sections), „Aufbau" (recorded run, n8n workflow, checks in code, campaign record in `localStorage`), „Lokal starten" (app, n8n run with mock AI or own key, creatives export), „Grenzen", „Weitere Projekte" (Bewerber-Cockpit), „Lizenz: MIT".
- [ ] **Step 3:** `.github/workflows/deploy.yml`: the Cockpit's jobs `check`, `build` (`VITE_BASE: /${{ github.event.repository.name }}/`, no Supabase) and `deploy`.
- [ ] **Step 4:** Scan tracked files for the hook word, the employer name, `.env`/credentials files and key patterns. Expected: no output.
- [ ] **Step 5:** Commit: `docs: README, screenshots and CI for GitHub Pages`.
- [ ] **Step 6:** Ask the user, in a paragraph of its own: "Shall I create the public GitHub repo kampagnen-studio, push main and turn on GitHub Pages?" Stop until yes.
- [ ] **Step 7:** `gh repo create kampagnen-studio --public --source . --push`, enable Pages (`build_type=workflow`), `gh run watch` — Expected: green. Check the live link at 1440 px and 390 px.

### Task 5: Link from the Cockpit

- [ ] **Step 1:** In `~/Developer/bewerber-cockpit/README.md`, under „Prototyp: Kundendaten auslesen" and „Prototyp: Landingpage, Creatives und Freigabe": `Auch als eigenes Projekt, ohne Anmeldung: [Kampagnen-Studio](https://github.com/ghassanabukhaled/kampagnen-studio) · [Live](https://ghassanabukhaled.github.io/kampagnen-studio/)`
- [ ] **Step 2:** Commit in the Cockpit; do not push without asking (a push to its `main` also deploys its Edge Functions).
