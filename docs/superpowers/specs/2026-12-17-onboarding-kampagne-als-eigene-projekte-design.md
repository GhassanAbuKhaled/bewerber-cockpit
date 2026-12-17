# Onboarding and Kampagne as their own project

Date: 2026-12-17. Status: approved. Changed the same day: **one** project with
both tabs, not two (see "Change").

## Why

The Cockpit has two agency tabs, **Onboarding** (step 3: questionnaire and
call transcript become checked customer data) and **Kampagne** (steps 4–5:
landing page, ad creatives, approval). Today they sit behind the agency login
of the Bewerber-Cockpit, so a portfolio visitor never sees them.

Goal: together they become **one portfolio project of their own**, with its own
repo, live link, README and screenshots. Someone opening it should find one
clear idea, from customer data to an approved campaign, and be able to try it
in under a minute.

## Change (2026-12-17)

The first version of this design split the two tabs into two repos, connected
by a JSON file. The user corrected that: the Kampagnen-Studio belongs **with**
the Onboarding, in one project, like the two tabs in the Cockpit. The file
handover is dropped. The work done for the first version (recorded run, n8n
workflow and its tests, mock AI, name field) carries over unchanged.

## Goals

- One new public repo **`kampagnen-studio`**: a Vite + React app deployed to
  GitHub Pages, with two tabs, **Onboarding** and **Kampagne**, and the landing
  page as its own small page (`landingpage.html`), as in the Cockpit.
- It runs **without login, without a backend and without cost** to the owner.
- The flow is the Cockpit's: Onboarding → clear the open points →
  „Landingpage & Creatives erzeugen" → the Kampagne tab opens with the new
  campaign. „Mit Beispieldaten öffnen" still works on the Kampagne tab.
- README, screenshots, unit tests and CI (lint, typecheck, test, build,
  deploy).

## Non-goals

- No change to how the Cockpit works. Its two tabs stay.
- No shared npm package or monorepo. Code is copied on purpose.
- No live AI run in the public demo (see "Onboarding: recorded run").
- No real database. The campaign record stays in `localStorage`, as today.
- No file download or upload between the tabs.
- Not on the portfolio website (`myPortfolio`) in this work (user's decision,
  2026-12-17).

## Anti-goals (a failure even if it works)

- A public page that can trigger a paid AI call.
- Private material in the public repo: `docs/interview/` is never copied, and no
  employer or product names enter it. Secrets (`.env`, n8n credentials) never
  enter it either.
- The Cockpit breaks or loses its end-to-end story.

## Approaches considered

1. **One new repo with both tabs (chosen, after the user's correction).** Keeps
   the story from customer data to approved campaign in one place, the way it
   works in the Cockpit.
2. **Two new repos connected by a JSON file** (first choice, dropped). Each
   would stand alone, but the user wants them together.
3. **Same repo, own public pages.** Least work, but it stays inside the
   Cockpit repo.

## The design

### Source

Copied from `bewerber-cockpit` at commit `bcbbfec`. Fresh git history; the
first commit names that source commit. Local folder:
`~/Developer/kampagnen-studio`.

### Shell and routes

- A honey strip „Demo – fiktiver Kunde, fiktive Daten", then a petrol header
  with the wordmark „Kampagnen-Studio", the tabs **Onboarding** and
  **Kampagne**, a name field „Ihr Name" (no login: it says who confirmed and
  who approved; empty means „Demo") and a link to the repo.
- Hash routing, as in the Cockpit: `/` → `/onboarding`; `/onboarding`;
  `/kampagne` (newest campaign) and `/kampagne/:id`; `/creative/:angle/:format`
  without the shell, for the PNG export.

### Onboarding: recorded run

1. Questionnaire and transcript, pre-filled with the invented example and
   read-only, with the note that the demo plays back a real run recorded with
   exactly these texts, and how to run your own texts locally (README).
2. „Kundendaten auslesen" plays the recorded answer after about 5 seconds, with
   the run strip. A label says „Aufgezeichneter Lauf".
3. The person clears the open points, as today.
4. „Landingpage & Creatives erzeugen" creates the campaign record (confirmed by
   the name in the header) and opens it on the Kampagne tab.

The repo carries the real workflow: `n8n/kundendaten-auslesen.json` (node
logic unchanged, notes reworded), its tests, a minimal compose file, a mock AI
that answers with the recorded reply (free local run), and `scripts/lauf.mjs`
to run the example or your own texts.

### Kampagne

As in the Cockpit: three tabs (Landingpage, Creatives, Freigabe), the landing
page as its own page with test applications, approval with checks and the Meta
JSON. Without a campaign: „Zum Onboarding" or „Mit Beispieldaten öffnen".
`localStorage` key `kampagnen-studio.kampagnen.v1`.

### The repo

- UI text and README in German. License MIT. Same tooling and versions as the
  Cockpit.
- README: pitch, live link, screenshots, what it shows, how it is built, run
  locally (app, n8n run, creatives export), limits, link to the Cockpit.
- CI: lint, typecheck, test on push and PR; build and deploy to GitHub Pages
  on `main`. No secrets.
- Name guard: a local copy of the Cockpit's name-blocking hook; before the
  first push a scan of all tracked files for that word, the employer's name and
  secrets must find nothing.

### The Cockpit

Code stays as it is. The two README sections about the prototypes each get one
line linking to the new project.

## Constraints

- Creating the GitHub repo, pushing and turning on Pages need the user's
  go-ahead at that step.
- Work is checked in the browser (desktop and phone width) before it counts as
  done.
