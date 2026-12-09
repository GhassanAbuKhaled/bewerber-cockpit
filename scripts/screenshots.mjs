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
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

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

  // 5. The rest.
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
