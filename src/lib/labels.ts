/** German labels for the values stored in the database. */

export const STATUSES = ['neu', 'kontaktiert', 'gespraech', 'eingestellt', 'abgesagt'] as const
export type ApplicationStatus = (typeof STATUSES)[number]

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  neu: 'Neu',
  kontaktiert: 'Kontaktiert',
  gespraech: 'Gespräch',
  eingestellt: 'Eingestellt',
  abgesagt: 'Abgesagt',
}

export type Recommendation = 'einladen' | 'pruefen' | 'absagen'

export const RECOMMENDATION_LABELS: Record<Recommendation, string> = {
  einladen: 'Einladen',
  pruefen: 'Prüfen',
  absagen: 'Absagen',
}

export type ScoringStatus = 'pending' | 'done' | 'failed'

export const CLIENT_TYPE_LABELS: Record<string, string> = {
  krankenhaus: 'Krankenhaus',
  pflegeheim: 'Pflegeheim',
  ambulante_pflege: 'Ambulante Pflege',
}

export const LEAD_CATEGORY_LABELS: Record<string, string> = {
  ...CLIENT_TYPE_LABELS,
  sonstige: 'Sonstige',
}

export function isStatus(value: string): value is ApplicationStatus {
  return (STATUSES as readonly string[]).includes(value)
}

export function isRecommendation(value: string | null): value is Recommendation {
  return value === 'einladen' || value === 'pruefen' || value === 'absagen'
}
