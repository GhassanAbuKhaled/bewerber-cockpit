/**
 * Exports the ad creatives as PNG files: three angles in three sizes, each
 * a screenshot of the HTML template at its real size (1080 px wide).
 *
 *   1. npm run dev
 *   2. node scripts/creatives.mjs [output folder]
 *
 * By default it exports the example campaign (the recorded data of step 3
 * with both open points cleared). KAMPAGNE=<file.json> exports a campaign
 * record saved from the Cockpit instead.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const BASE = process.env.SHOT_BASE ?? 'http://localhost:5173/bewerber-cockpit/'
const OUT = process.argv[2] ?? 'docs/creatives'
const ANGLES = ['gehalt', 'team', 'flexibel']
const FORMATS = [
  { id: '1x1', width: 1080, height: 1080 },
  { id: '4x5', width: 1080, height: 1350 },
  { id: '9x16', width: 1080, height: 1920 },
]
const record = process.env.KAMPAGNE ? JSON.parse(readFileSync(process.env.KAMPAGNE, 'utf8')) : null
const query = record ? `kampagne=${record.id}` : 'beispiel'
const slug = (record?.kunde ?? 'Haus Kranichwiese')
  .toLowerCase()
  .replace(/ä/g, 'ae')
  .replace(/ö/g, 'oe')
  .replace(/ü/g, 'ue')
  .replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const problems = []

for (const format of FORMATS) {
  const context = await browser.newContext({
    viewport: { width: format.width, height: format.height },
    deviceScaleFactor: 1,
  })
  if (record) {
    await context.addInitScript((value) => {
      localStorage.setItem('bewerber-cockpit.kampagnen.v1', JSON.stringify({ [value.id]: value }))
    }, record)
  }
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(error.message))
  for (const angle of ANGLES) {
    await page.goto(`${BASE}#/creative/${angle}/${format.id}?${query}`)
    const ready = page.locator('[data-ready="ja"]')
    try {
      await ready.waitFor({ timeout: 10_000 })
    } catch {
      problems.push(`${angle} ${format.id}: not rendered (missing data?)`)
      continue
    }
    await page.waitForTimeout(150)
    const file = `${OUT}/${slug}-${angle}-${format.width}x${format.height}.png`
    await page.locator('[data-creative]').screenshot({ path: file })
    console.log(`  ${file}`)
  }
  await context.close()
}

await browser.close()
if (problems.length > 0) {
  console.log('\nProblems:')
  for (const problem of problems) console.log(`  ${problem}`)
  process.exitCode = 1
}
