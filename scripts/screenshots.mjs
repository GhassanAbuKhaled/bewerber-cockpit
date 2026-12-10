/**
 * Screenshots of every key screen at 390 px and 1440 px.
 *
 *   1. Start the local Supabase stack and `npm run dev` (see README, "Lokal starten").
 *   2. node scripts/screenshots.mjs [output folder]
 *
 * The script plays n8n itself: after it has sent an application it writes a
 * score straight into the LOCAL database (docker exec into the Supabase
 * container). It never talks to a hosted project, and it leaves test
 * applications behind, so reset the local data afterwards (`supabase db reset`).
 * On the page "Onboarding" it answers with a recorded example instead of
 * asking the AI.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
// A recorded answer of the workflow "Kundendaten auslesen" (Node 24 reads the TypeScript file as it is).
import { EXAMPLE_ANSWER } from '../src/lib/customer-data.fixture.ts'

const BASE = process.env.SHOT_BASE ?? 'http://localhost:5173/bewerber-cockpit/'
const OUT = process.argv[2] ?? 'docs/screenshots/all'
// SHOT_ONLY=live,dash limits the run to some flows, SHOT_SIZE=390 to one width.
const ONLY = process.env.SHOT_ONLY?.split(',')
const DB_CONTAINER = 'supabase_db_bewerber-cockpit'
const APPLY_JOB = 'a1000000-0000-4000-8000-000000000002'

const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844, isMobile: true, hasTouch: true },
]

const LOGINS = {
  klinik: ['demo.klinik@example.com', 'Demo-Klinik-2026'],
  agentur: ['demo.agentur@example.com', 'Demo-Agentur-2026'],
}

function sql(query) {
  return execFileSync('docker', ['exec', DB_CONTAINER, 'psql', '-U', 'postgres', '-Atc', query], {
    encoding: 'utf8',
  }).trim()
}

/** What n8n would write a few seconds after the application came in. */
function scoreNewestApplication() {
  sql(`
    update public.applications
    set score = 86,
        ai_recommendation = 'einladen',
        ai_summary = 'Examinierte Pflegefachkraft mit mehrjähriger Erfahrung auf der Intensivstation. Erfüllt alle Muss-Kriterien der Stelle und kann kurzfristig anfangen.',
        ai_strengths = array['Pflegeexamen', 'Intensiverfahrung', 'Kurzfristig verfügbar'],
        ai_open_questions = array['Schichtwünsche', 'Gehaltsvorstellung'],
        scoring_status = 'done',
        scored_by = 'n8n',
        scored_at = now()
    where id = (
      select id from public.applications
      where scoring_status = 'pending' and created_at > now() - interval '2 minutes'
      order by created_at desc limit 1
    )
  `)
}

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const problems = []

for (const size of SIZES.filter((candidate) => !process.env.SHOT_SIZE || candidate.name === process.env.SHOT_SIZE)) {
  const mobile = Boolean(size.isMobile)
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  })
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`[${size.name}] console: ${message.text().slice(0, 300)}`)
  })
  page.on('pageerror', (error) => problems.push(`[${size.name}] page error: ${error.message.slice(0, 300)}`))

  const shot = async (name, options = {}) => {
    if (ONLY && !ONLY.some((prefix) => name.startsWith(prefix))) return
    // In a picture of the whole page a sticky bar belongs where the page ends, not where the screen ended.
    const unstick = options.fullPage
      ? await page.addStyleTag({ content: '.sticky { position: static !important; }' })
      : null
    await page.screenshot({ path: `${OUT}/${name}-${size.name}.png`, ...options })
    await unstick?.evaluate((node) => node.remove())
    console.log(`  ${name}-${size.name}.png`)
  }
  const wants = (prefix) => !ONLY || ONLY.some((only) => only.startsWith(prefix) || prefix.startsWith(only))
  const open = async (hash) => {
    await page.goto(`${BASE}#${hash}`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(500)
  }
  // The radio inputs are visually hidden; a person taps the card around them.
  const choose = (label) =>
    page
      .locator('label')
      .filter({ hasText: new RegExp(`^${label}$`) })
      .click()
  const login = async (who) => {
    await page.goto(`${BASE}#/`)
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.locator('#email').fill(LOGINS[who][0])
    await page.locator('#password').fill(LOGINS[who][1])
    await page.locator('button[type=submit]').click()
    await page.waitForURL(/#\/dashboard/)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(600)
  }

  console.log(`${size.width} px`)
  sql('delete from public.rate_limit_events')

  // 1. Live demo: send an application and watch it arrive.
  if (wants('live')) {
    await open('/live')
    await shot('live-1-start')
    await page.getByRole('button', { name: 'Beispiel-Bewerbung ausfüllen' }).click()
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await page.locator('#consent').click()
    await shot('live-2-filled')
    await page.getByRole('button', { name: 'Bewerbung absenden' }).click()
    await page.getByText('Wir melden uns schnell bei dir').waitFor()
    await page.waitForTimeout(mobile ? 3000 : 900)
    await shot('live-3-scoring')
    scoreNewestApplication()
    await page.waitForTimeout(450)
    await shot('live-4-ring')
    await page.waitForTimeout(1400)
    await shot('live-4-scored')

    // n8n offline: after 20 seconds the row calms down.
    if (mobile) await page.getByRole('tab', { name: 'Bewerbung' }).click()
    await page.getByRole('button', { name: 'Beispiel-Bewerbung ausfüllen' }).click()
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await page.locator('#consent').click()
    await page.getByRole('button', { name: 'Bewerbung absenden' }).click()
    await page.waitForTimeout(22_500)
    await shot('live-5-waiting')
  }

  // 2. Short application on its own page.
  if (wants('apply')) {
    await open('/stellen')
    await shot('jobs', { fullPage: true })
    await open(`/bewerben/${APPLY_JOB}`)
    await shot('apply-1-beruf', { fullPage: true })
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(400)
    await shot('apply-1-fehler', { fullPage: true })
    await choose('Nein')
    await page.getByRole('button', { name: 'Ein Jahr mehr' }).click()
    await page.getByRole('button', { name: 'Ein Jahr mehr' }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await choose('Teilzeit')
    await choose('Ja')
    await page.getByRole('button', { name: 'In 1 Monat' }).click()
    await shot('apply-2-start', { fullPage: true })
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.waitForTimeout(450)
    await page.locator('#first_name').fill('Jana')
    await page.locator('#last_name').fill('Petersen')
    await page.locator('#phone').fill('0171 3920042')
    await page.locator('#email').fill('jana.petersen')
    await page.locator('#message').click()
    await page.waitForTimeout(200)
    await shot('apply-3-kontakt', { fullPage: true })
    await page.locator('#email').fill('jana.petersen@example.com')
    await page.locator('#consent').click()
    await page.getByRole('button', { name: 'Bewerbung absenden' }).click()
    await page.getByText('Wir melden uns schnell bei dir').waitFor()
    await page.waitForTimeout(1300)
    await shot('apply-4-danke', { fullPage: true })
  }

  // 3. Dashboard of a facility.
  if (wants('dash')) {
    await login('klinik')
    await shot('dash-1-liste')
    await shot('dash-1-liste-ganz', { fullPage: true })
    await open('/dashboard?ansicht=pipeline')
    await shot('dash-2-pipeline')
    await open('/dashboard')
    await page
      .getByRole('link', { name: /Olena Kovalenko/ })
      .first()
      .click()
    await page.waitForTimeout(1300)
    await shot('dash-3-drawer')
    if (!mobile) {
      await page
        .getByRole('dialog')
        .locator('.overflow-y-auto')
        .first()
        .evaluate((node) => node.scrollTo(0, 99_999))
      await page.waitForTimeout(300)
      await shot('dash-3-drawer-unten')
    } else {
      await shot('dash-3-drawer-ganz', { fullPage: true })
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    await page.keyboard.press('Control+k')
    await page.waitForTimeout(400)
    await page.keyboard.type('ol')
    await page.waitForTimeout(400)
    await shot('dash-4-palette')
    await page.keyboard.press('Escape')
    await open('/dashboard?suche=zzzz')
    await shot('dash-5-leer')
  }

  // 4. Agency: leads.
  if (wants('leads')) {
    await login('agentur')
    await shot('leads')
    await shot('leads-ganz', { fullPage: true })
  }

  // 5. Agency: onboarding. The answer of the workflow is the recorded example, without an AI call.
  //    Then steps 4 and 5 from the same data: landing page, creatives, approval.
  if (wants('onboarding') || wants('kampagne')) {
    await login('agentur')
    await page.route('**/functions/v1/extract-customer-data', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(EXAMPLE_ANSWER) })
        : route.fallback(),
    )
    await open('/dashboard/onboarding')
    await shot('onboarding-1-texte')
    await page.getByRole('button', { name: 'Kundendaten auslesen' }).click()
    await page.getByRole('heading', { name: 'Kundendaten zur Prüfung' }).waitFor()
    // The bars sweep in for about 1.3 seconds.
    await page.waitForTimeout(1600)
    await shot('onboarding-2-offen')
    // The table of all entries opens on the tab with the contradiction.
    await page.getByRole('tab', { name: /^Gehalt/ }).click()
    // The click scrolled the page; the picture of the whole page starts at the top.
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(300)
    await shot('onboarding-2-offen-ganz', { fullPage: true })
    // A person clears both open points.
    await page.getByRole('button', { name: '3.800 € gilt' }).click()
    await page.getByLabel('Antwort des Kunden eintragen').fill('Früh- und Spätdienst')
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    // Back to the top: that is where the status says "Bereit".
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(400)
    await shot('onboarding-3-bereit')
    await shot('onboarding-3-bereit-ganz', { fullPage: true })
    await page.unroute('**/functions/v1/extract-customer-data')

    await page.getByRole('button', { name: 'Landingpage & Creatives erzeugen' }).click()
    await page.getByRole('heading', { name: 'Landingpage & Creatives' }).waitFor()
    // The notice "erzeugt" is shown live; in the pictures it would cover the navigation.
    await page.addStyleTag({ content: '[data-sonner-toaster] { display: none !important; }' })
    // The landing page loads in its frame; the choices rise in.
    await page.waitForTimeout(1800)
    await shot('kampagne-1-landingpage')
    await page.getByRole('switch', { name: 'Quellen anzeigen' }).click()
    await page.waitForTimeout(500)
    await shot('kampagne-1-quellen')
    await page.getByRole('switch', { name: 'Quellen anzeigen' }).click()
    await page.getByRole('tab', { name: 'Creatives' }).click()
    await page.waitForTimeout(1200)
    await shot('kampagne-2-creatives')
    await shot('kampagne-2-creatives-ganz', { fullPage: true })
    await page.getByRole('button', { name: /Team, Story und Reel 9:16/ }).click()
    await page.waitForTimeout(400)
    await page.getByRole('heading', { name: 'Anzeigentext' }).scrollIntoViewIfNeeded()
    await shot('kampagne-2-story')
    await page.getByRole('tab', { name: /Freigabe/ }).click()
    await page.waitForTimeout(800)
    await shot('kampagne-3-freigabe')
    await page.getByRole('button', { name: 'Testbewerbung senden' }).click()
    await page.getByText('Kunde hat zugestimmt').click()
    await page.getByRole('button', { name: 'Freigeben' }).click()
    await page.getByText('Kampagne pausiert angelegt (Demo)', { exact: true }).first().waitFor()
    await page.waitForTimeout(800)
    await shot('kampagne-4-freigegeben')
    await shot('kampagne-4-freigegeben-ganz', { fullPage: true })
  }

  // 6. The landing page on its own, as an applicant opens it from an ad (example data, no login).
  if (wants('landing')) {
    await page.goto(`${BASE}landingpage.html?beispiel`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(900)
    await shot('landing-1-start')
    // Scroll once through the page, so every section has come in.
    const height = await page.evaluate(() => document.body.scrollHeight)
    for (let y = 0; y < height; y += 400) {
      await page.evaluate((top) => window.scrollTo(0, top), y)
      // Time for the browser to notice the section and start its entrance.
      await page.waitForTimeout(150)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(600)
    await shot('landing-1-ganz', { fullPage: true })
    await page.goto(`${BASE}landingpage.html?beispiel&quellen=1`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(900)
    await shot('landing-2-quellen')
  }

  // 7. The rest.
  if (wants('misc')) {
    await page.goto(`${BASE}#/`)
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await open('/')
    await shot('misc-login', { fullPage: true })
    await open('/datenschutz')
    await shot('misc-datenschutz')
    await open('/gibt-es-nicht')
    await shot('misc-404')
  }

  await context.close()
}

await browser.close()

if (problems.length > 0) {
  console.log('\nProblems in the browser console:')
  for (const problem of [...new Set(problems)]) console.log(`  ${problem}`)
  process.exitCode = 1
}
