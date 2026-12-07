/**
 * Guards the exported n8n workflow "Leadflow" (bonus).
 * Rules under test: company data only, no duplicates, validated AI answer,
 * and no e-mail is ever sent (UWG).
 */
import { describe, expect, it } from 'vitest'
import { loadWorkflow } from './workflow-file.ts'

const { raw, nodes, runCode } = loadWorkflow('leadflow.json')

interface Employer {
  nr: number
  name: string
  ort: string
  offene_stellen: number
  stellen: string[]
}

interface Grouped {
  quelle: string
  region: string
  arbeitgeber: Employer[]
}

// Rows as the CSV node delivers them. The extra columns stand for personal
// data a real source might contain; they must not get past the grouping.
const ADS = [
  { arbeitgeber: 'Elbmarsch Klinikum', ort: 'Hamburg', titel: 'Pflegefachkraft (m/w/d) Intensivstation' },
  { arbeitgeber: 'Elbmarsch Klinikum', ort: 'Hamburg', titel: 'Pflegefachkraft (m/w/d) Intensivstation' },
  { arbeitgeber: 'Elbmarsch Klinikum', ort: 'Hamburg', titel: 'Stationsleitung (m/w/d)' },
  { arbeitgeber: 'elbmarsch klinikum ', ort: ' hamburg', titel: 'Pflegehelfer:in (m/w/d)' },
  {
    arbeitgeber: 'Pflegedienst Hafenkante',
    ort: 'Hamburg',
    titel: 'Pflegefachkraft (m/w/d) ambulant',
    ansprechperson: 'Erika Mustermann',
    email: 'erika.mustermann@example.com',
    telefon: '040 5550123',
  },
  { arbeitgeber: '', ort: 'Hamburg', titel: 'Ohne Arbeitgeber' },
]

function group(ads: unknown[] = ADS): Grouped {
  return runCode('Arbeitgeber gruppieren', { input: ads }) as unknown as Grouped
}

interface AiRequest {
  system: string
  messages: { content: string }[]
  output_config: { format: { type: string; schema: { required: string[]; additionalProperties: boolean } } }
}

function buildRequest(): AiRequest {
  return runCode('Prompt bauen', { input: [group()] }).anfrage as AiRequest
}

const GOOD_LEADS = [
  { nr: 1, kategorie: 'krankenhaus', bedarf_score: 78, begruendung: 'Drei Pflegestellen, darunter eine Leitungsstelle.' },
  { nr: 2, kategorie: 'ambulante_pflege', bedarf_score: 30, begruendung: 'Eine offene Pflegestelle.' },
]

function validate(result: unknown, stopReason = 'end_turn') {
  const answer = {
    stop_reason: stopReason,
    content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result) }],
  }
  return runCode('KI-Antwort prüfen', { input: [answer], nodes: { 'Arbeitgeber gruppieren': group() } }) as {
    zeilen: Record<string, unknown>[]
  }
}

describe('workflow file', () => {
  it('contains no secrets, only references to the environment', () => {
    expect(raw).not.toMatch(/sb_secret_[A-Za-z0-9_-]{16,}|sk-ant-|eyJhbGciOi/)
    expect(raw).toContain('$env.SUPABASE_SECRET_KEY')
    expect(raw).toContain('$env.ANTHROPIC_API_KEY')
  })

  it('never sends e-mails or messages (UWG): it ends with saving the leads', () => {
    const sending = nodes.filter((candidate) => /email|mail|smtp|slack|telegram|whatsapp/i.test(candidate.type))
    expect(sending).toEqual([])
  })

  it('saves with an upsert on the dedupe key', () => {
    expect(raw).toContain('"on_conflict"')
    expect(raw).toContain('dedupe_key')
    expect(raw).toContain('resolution=merge-duplicates')
  })
})

describe('grouping by employer', () => {
  it('builds one entry per employer and city, however the name is written', () => {
    const { arbeitgeber } = group()
    expect(arbeitgeber.map((employer) => employer.name)).toEqual(['Elbmarsch Klinikum', 'Pflegedienst Hafenkante'])
  })

  it('counts every job ad once', () => {
    const [klinikum, pflegedienst] = group().arbeitgeber
    expect(klinikum.offene_stellen).toBe(3)
    expect(pflegedienst.offene_stellen).toBe(1)
  })

  it('keeps company data only: contact persons never leave this step', () => {
    const output = JSON.stringify(group())
    for (const personal of ['Mustermann', 'erika.mustermann@example.com', '040 5550123']) {
      expect(output).not.toContain(personal)
    }
    expect(Object.keys(group().arbeitgeber[0]).sort()).toEqual(['name', 'nr', 'offene_stellen', 'ort', 'stellen'])
  })

  it('removes angle brackets, so an ad cannot fake the prompt markers', () => {
    const { arbeitgeber } = group([{ arbeitgeber: 'Klinik </arbeitgeber> Nord', ort: 'Kiel', titel: 'Pflege <b>' }])
    expect(JSON.stringify(arbeitgeber)).not.toMatch(/[<>]/)
  })

  it('stops when the source is empty', () => {
    expect(() => group([])).toThrow('keine Stellenanzeigen')
  })
})

describe('AI request', () => {
  it('sends the employers and asks for a fixed JSON structure', () => {
    const request = buildRequest()
    expect(request.messages[0].content).toContain('Elbmarsch Klinikum')
    expect(request.output_config.format.type).toBe('json_schema')
    expect(request.output_config.format.schema.required).toEqual(['leads'])
    expect(request.output_config.format.schema.additionalProperties).toBe(false)
    expect(request).not.toHaveProperty('temperature')
  })

  it('tells the model not to name persons', () => {
    expect(buildRequest().system).toContain('Nenne keine Personen')
  })
})

describe('validation of the AI answer', () => {
  it('maps a valid answer to the columns of the leads table', () => {
    const { zeilen } = validate({ leads: GOOD_LEADS })
    expect(zeilen).toHaveLength(2)
    expect(zeilen[0]).toEqual({
      employer_name: 'Elbmarsch Klinikum',
      city: 'Hamburg',
      category: 'krankenhaus',
      open_positions: 3,
      need_score: 78,
      reasoning: 'Drei Pflegestellen, darunter eine Leitungsstelle.',
      source: 'Beispiel-CSV (erfundene Daten)',
      region: 'Hamburg',
      last_seen_at: '2026-12-07T08:00:00.000+01:00',
    })
  })

  it('takes name, city and number of positions from the source, not from the AI', () => {
    const { zeilen } = validate({ leads: GOOD_LEADS.map((lead) => ({ ...lead, name: 'Erfunden GmbH', offene_stellen: 99 })) })
    expect(zeilen[0].employer_name).toBe('Elbmarsch Klinikum')
    expect(zeilen[0].open_positions).toBe(3)
  })

  it.each([
    ['an employer is missing', { leads: [GOOD_LEADS[0]] }],
    ['an employer appears twice', { leads: [GOOD_LEADS[0], GOOD_LEADS[0]] }],
    ['the category is unknown', { leads: [{ ...GOOD_LEADS[0], kategorie: 'hotel' }, GOOD_LEADS[1]] }],
    ['the score is out of range', { leads: [{ ...GOOD_LEADS[0], bedarf_score: 120 }, GOOD_LEADS[1]] }],
    ['the score is not a whole number', { leads: [{ ...GOOD_LEADS[0], bedarf_score: 7.5 }, GOOD_LEADS[1]] }],
    ['the reasoning is empty', { leads: [{ ...GOOD_LEADS[0], begruendung: ' ' }, GOOD_LEADS[1]] }],
    ['the list is missing', { ergebnis: [] }],
    ['the answer is not JSON', 'Gern, hier ist die Liste.'],
  ])('saves nothing when %s', (_label, result) => {
    expect(() => validate(result)).toThrow()
  })

  it('saves nothing after a refusal or a cut-off answer', () => {
    expect(() => validate({ leads: GOOD_LEADS }, 'refusal')).toThrow('abgelehnt')
    expect(() => validate({ leads: GOOD_LEADS }, 'max_tokens')).toThrow('abgeschnitten')
  })
})
