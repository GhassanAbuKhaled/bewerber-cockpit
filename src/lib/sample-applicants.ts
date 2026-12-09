/**
 * Fictional applicants for the button "Beispiel-Bewerbung ausfüllen".
 *
 * Everything is invented. Phone numbers come from the ranges the
 * Bundesnetzagentur reserves for film and TV, e-mail addresses use the
 * reserved domain example.com (same rule as supabase/seed.sql).
 */
import type { EmploymentType, JobGroup } from '@shared/application-schema.ts'

export interface SampleApplicant {
  first_name: string
  last_name: string
  phone: string
  email: string
  job_group: JobGroup
  experience_years: number
  has_nursing_exam: boolean
  employment_type: EmploymentType
  has_drivers_license: boolean
  /** Earliest start, counted in days from today. */
  startInDays: number
  message: string
}

const NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Lena', 'Hartmann'],
  ['Jonas', 'Petersen'],
  ['Aylin', 'Demir'],
  ['Milan', 'Kovač'],
  ['Sofia', 'Rossi'],
  ['Tobias', 'Brandt'],
  ['Amara', 'Okafor'],
  ['Katarzyna', 'Nowak'],
  ['Daniel', 'Schulte'],
  ['Fatima', 'Haddad'],
  ['Marie', 'Lindner'],
  ['Paul', 'Winkler'],
  ['Elif', 'Aksoy'],
  ['Hannah', 'Vogt'],
  ['Luca', 'Marino'],
  ['Nina', 'Jansen'],
]

type Profile = Pick<
  SampleApplicant,
  'experience_years' | 'has_nursing_exam' | 'employment_type' | 'has_drivers_license' | 'startInDays' | 'message'
>

// Strong, middling and thin profiles on purpose: the scores in the demo should differ.
const PROFILES: Record<JobGroup, readonly Profile[]> = {
  pflegefachkraft: [
    {
      experience_years: 7,
      has_nursing_exam: true,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 30,
      message:
        'Seit sieben Jahren auf einer chirurgischen Intensivstation, Fachweiterbildung Intensivpflege abgeschlossen.',
    },
    {
      experience_years: 11,
      has_nursing_exam: true,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 90,
      message:
        'Stellvertretende Stationsleitung in der Anästhesie. Nacht- und Wochenenddienste sind für mich kein Problem.',
    },
    {
      experience_years: 3,
      has_nursing_exam: true,
      employment_type: 'teilzeit',
      has_drivers_license: false,
      startInDays: 45,
      message: 'Aktuell in der Kardiologie. Ich möchte in die Intensivpflege wechseln und suche eine 75-%-Stelle.',
    },
    {
      experience_years: 1,
      has_nursing_exam: true,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 0,
      message: 'Examen im letzten Jahr, seitdem in der stationären Langzeitpflege. Ich kann sofort anfangen.',
    },
    {
      experience_years: 0,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: true,
      startInDays: 14,
      message:
        'Quereinstieg aus der Gastronomie. Ich habe ein Praktikum im Pflegeheim gemacht und möchte in die Pflege.',
    },
  ],
  pflegehilfskraft: [
    {
      experience_years: 4,
      has_nursing_exam: false,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 30,
      message: 'Einjährige Ausbildung zur Pflegehelferin, vier Jahre Grundpflege auf einer internistischen Station.',
    },
    {
      experience_years: 1,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: false,
      startInDays: 14,
      message: 'Pflegebasiskurs abgeschlossen, bisher in der ambulanten Pflege. Schichtdienst ist möglich.',
    },
    {
      experience_years: 0,
      has_nursing_exam: false,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 0,
      message: 'Quereinstieg aus dem Einzelhandel. Ich möchte mich zur Pflegehelferin qualifizieren.',
    },
  ],
  betreuungskraft: [
    {
      experience_years: 5,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: true,
      startInDays: 30,
      message: 'Qualifizierung nach § 43b, fünf Jahre Betreuung in einem Wohnbereich für Menschen mit Demenz.',
    },
    {
      experience_years: 0,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: false,
      startInDays: 14,
      message: 'Ich habe meine Großmutter gepflegt und möchte die Qualifizierung zur Betreuungskraft machen.',
    },
  ],
  mfa: [
    {
      experience_years: 6,
      has_nursing_exam: false,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 60,
      message: 'Sechs Jahre in einer internistischen Praxis, sicher in Blutentnahme, EKG und Abrechnung.',
    },
    {
      experience_years: 1,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: false,
      startInDays: 30,
      message: 'Ausbildung im letzten Jahr abgeschlossen, bisher in einer Hausarztpraxis.',
    },
  ],
  sonstige: [
    {
      experience_years: 2,
      has_nursing_exam: false,
      employment_type: 'teilzeit',
      has_drivers_license: true,
      startInDays: 30,
      message: 'Zwei Jahre im Patiententransport eines Krankenhauses. Ich suche den Einstieg in die Pflege.',
    },
    {
      experience_years: 0,
      has_nursing_exam: false,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      startInDays: 0,
      message: 'Quereinstieg aus der Logistik. Ich bin körperlich belastbar und kann sofort anfangen.',
    },
  ],
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]
}

function twoDigits(random: () => number): string {
  return String(Math.min(99, Math.floor(random() * 100))).padStart(2, '0')
}

/** "Kovač" becomes "kovac", "Müller" becomes "mueller": safe for an e-mail address. */
function toMailPart(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[^a-z]/g, '')
}

/**
 * A random fictional applicant that fits the profession of the job.
 * `random` can be replaced in tests.
 */
export function randomSampleApplicant(
  jobGroup: JobGroup | undefined,
  random: () => number = Math.random,
): SampleApplicant {
  const group: JobGroup = jobGroup ?? 'pflegefachkraft'
  const [first_name, last_name] = pick(NAMES, random)
  const profile = pick(PROFILES[group], random)
  // Reserved for media use: 0171 39200 00–99 and 0176 040690 00–99.
  const phone = random() < 0.5 ? `0171 39200${twoDigits(random)}` : `0176 040690${twoDigits(random)}`

  return {
    first_name,
    last_name,
    phone,
    email: `${toMailPart(first_name)}.${toMailPart(last_name)}@example.com`,
    job_group: group,
    ...profile,
  }
}
