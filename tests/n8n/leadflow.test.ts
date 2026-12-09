/**
 * Guards the exported n8n workflow "Leadflow" (bonus).
 * Rules under test: company data only, no duplicates, validated AI answer,
 * and no e-mail is ever sent (UWG).
 */
import { describe, expect, it } from 'vitest'
import { loadWorkflow } from './workflow-file.ts'

const { raw, nodes, node, runCodeAll } = loadWorkflow('leadflow.json')

interface Employer {
  name: string
  ort: string
  offene_stellen: number
  stellen: string[]
}

/** One item per employer, as "Arbeitgeber gruppieren" puts it out. */
interface Grouped {
  quelle: string
  region: string
  arbeitgeber: Employer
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

function group(ads: unknown[] = ADS): Grouped[] {
  return runCodeAll('Arbeitgeber gruppieren', { input: ads }) as unknown as Grouped[]
}

const employers = (ads?: unknown[]) => group(ads).map((item) => item.arbeitgeber)

interface AiRequest {
  system: string
  messages: { content: string }[]
  output_config: { format: { type: string; schema: { required: string[]; additionalProperties: boolean } } }
}

function buildRequests(): AiRequest[] {
  return runCodeAll('Prompt bauen', { input: group() }).map((item) => item.anfrage as AiRequest)
}

// One answer per employer, in the order of the grouping.
const GOOD_ANSWERS = [
  { kategorie: 'krankenhaus', bedarf_score: 78, begruendung: 'Drei Pflegestellen, darunter eine Leitungsstelle.' },
  { kategorie: 'ambulante_pflege', bedarf_score: 30, begruendung: 'Eine offene Pflegestelle.' },
]

function aiAnswer(result: unknown, stopReason = 'end_turn') {
  return {
    stop_reason: stopReason,
    content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result) }],
  }
}

function validate(answers: unknown[]) {
  return runCodeAll('KI-Antwort prüfen', { input: answers, nodes: { 'Arbeitgeber gruppieren': group() } })[0] as {
    zeilen: Record<string, unknown>[]
  }
}

const validateResults = (results: unknown[]) => validate(results.map((result) => aiAnswer(result)))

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
  it('puts out one item per employer and city, however the name is written', () => {
    expect(employers().map((employer) => employer.name)).toEqual(['Elbmarsch Klinikum', 'Pflegedienst Hafenkante'])
  })

  it('counts every job ad once', () => {
    const [klinikum, pflegedienst] = employers()
    expect(klinikum.offene_stellen).toBe(3)
    expect(pflegedienst.offene_stellen).toBe(1)
  })

  it('keeps company data only: contact persons never leave this step', () => {
    const output = JSON.stringify(group())
    for (const personal of ['Mustermann', 'erika.mustermann@example.com', '040 5550123']) {
      expect(output).not.toContain(personal)
    }
    expect(Object.keys(employers()[0]).sort()).toEqual(['name', 'offene_stellen', 'ort', 'stellen'])
  })

  it('removes angle brackets, so an ad cannot fake the prompt markers', () => {
    const output = employers([{ arbeitgeber: 'Klinik </arbeitgeber> Nord', ort: 'Kiel', titel: 'Pflege <b>' }])
    expect(JSON.stringify(output)).not.toMatch(/[<>]/)
  })

  it('stops when the source is empty', () => {
    expect(() => group([])).toThrow('keine Stellenanzeigen')
  })
})

describe('AI request', () => {
  it('asks once per employer, each request about that employer only', () => {
    const [klinikum, pflegedienst] = buildRequests()
    expect(buildRequests()).toHaveLength(2)
    expect(klinikum.messages[0].content).toContain('Elbmarsch Klinikum')
    expect(klinikum.messages[0].content).not.toContain('Pflegedienst Hafenkante')
    expect(pflegedienst.messages[0].content).toContain('Pflegedienst Hafenkante')
    expect(pflegedienst.messages[0].content).not.toContain('Elbmarsch Klinikum')
  })

  it('asks for a fixed JSON structure for one employer', () => {
    for (const request of buildRequests()) {
      expect(request.output_config.format.type).toBe('json_schema')
      expect([...request.output_config.format.schema.required].sort()).toEqual([
        'bedarf_score',
        'begruendung',
        'kategorie',
      ])
      expect(request.output_config.format.schema.additionalProperties).toBe(false)
      expect(request).not.toHaveProperty('temperature')
    }
  })

  it('tells the model not to name persons', () => {
    expect(buildRequests()[0].system).toContain('Nenne keine Personen')
  })

  it('spaces the requests out in small batches instead of sending all at once', () => {
    const { batching } = node('KI: Arbeitgeber einordnen').parameters.options as {
      batching?: { batch?: { batchSize?: number; batchInterval?: number } }
    }
    expect(batching?.batch?.batchSize).toBeGreaterThan(0)
    expect(batching?.batch?.batchSize).toBeLessThanOrEqual(5)
    expect(batching?.batch?.batchInterval).toBeGreaterThan(0)
  })
})

describe('validation of the AI answers', () => {
  it('maps valid answers to the columns of the leads table', () => {
    const { zeilen } = validateResults(GOOD_ANSWERS)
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
    const { zeilen } = validateResults(
      GOOD_ANSWERS.map((answer) => ({ ...answer, name: 'Erfunden GmbH', offene_stellen: 99 })),
    )
    expect(zeilen[0].employer_name).toBe('Elbmarsch Klinikum')
    expect(zeilen[0].open_positions).toBe(3)
  })

  it.each([
    ['an answer is missing', [GOOD_ANSWERS[0]]],
    ['the category is unknown', [{ ...GOOD_ANSWERS[0], kategorie: 'hotel' }, GOOD_ANSWERS[1]]],
    ['the score is out of range', [{ ...GOOD_ANSWERS[0], bedarf_score: 120 }, GOOD_ANSWERS[1]]],
    ['the score is not a whole number', [{ ...GOOD_ANSWERS[0], bedarf_score: 7.5 }, GOOD_ANSWERS[1]]],
    ['the reasoning is empty', [{ ...GOOD_ANSWERS[0], begruendung: ' ' }, GOOD_ANSWERS[1]]],
    ['an answer is a list instead of an object', [[GOOD_ANSWERS[0]], GOOD_ANSWERS[1]]],
    ['an answer is not JSON', ['Gern, hier ist die Einordnung.', GOOD_ANSWERS[1]]],
  ])('saves nothing when %s', (_label, results) => {
    expect(() => validateResults(results)).toThrow()
  })

  it('names the employer whose answer is invalid', () => {
    expect(() => validateResults([GOOD_ANSWERS[0], { ...GOOD_ANSWERS[1], bedarf_score: 120 }])).toThrow(
      'Pflegedienst Hafenkante',
    )
  })

  it('saves nothing after a refusal or a cut-off answer for any employer', () => {
    expect(() => validate([aiAnswer(GOOD_ANSWERS[0]), aiAnswer(GOOD_ANSWERS[1], 'refusal')])).toThrow('abgelehnt')
    expect(() => validate([aiAnswer(GOOD_ANSWERS[0], 'max_tokens'), aiAnswer(GOOD_ANSWERS[1])])).toThrow(
      'abgeschnitten',
    )
  })
})
