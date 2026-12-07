/** Colours per AI recommendation. Colour is never the only signal: the label is always written out too. */
import type { ApplicationStatus, Recommendation } from './labels'

export const RECOMMENDATION_TONE: Record<Recommendation, { stroke: string; text: string; chip: string }> = {
  einladen: { stroke: 'var(--moss)', text: 'text-moss', chip: 'bg-moss-soft text-moss' },
  pruefen: { stroke: 'var(--amber)', text: 'text-honey-ink', chip: 'bg-honey-soft text-honey-ink' },
  absagen: { stroke: 'var(--rust)', text: 'text-rust', chip: 'bg-rust-soft text-rust' },
}

/** One colour per stage: honey asks for attention, moss is the good end, grey the closed one. */
export const STATUS_TONE: Record<ApplicationStatus, { dot: string; chip: string }> = {
  neu: { dot: 'bg-honey', chip: 'bg-honey-soft text-honey-ink' },
  kontaktiert: { dot: 'bg-petrol-300', chip: 'bg-petrol-50 text-petrol-800' },
  gespraech: { dot: 'bg-petrol-700', chip: 'bg-petrol-100 text-petrol-900' },
  eingestellt: { dot: 'bg-moss', chip: 'bg-moss-soft text-moss' },
  abgesagt: { dot: 'bg-ink-muted/50', chip: 'bg-linen-200 text-muted-foreground' },
}

export type NeedLevel = 'hoch' | 'mittel' | 'gering' | 'offen'

export const NEED_LEVEL_LABELS: Record<NeedLevel, string> = {
  hoch: 'Hoher Bedarf',
  mittel: 'Mittlerer Bedarf',
  gering: 'Geringer Bedarf',
  offen: 'Noch nicht bewertet',
}

export function needLevel(score: number | null): NeedLevel {
  if (score === null) return 'offen'
  if (score >= 70) return 'hoch'
  if (score >= 40) return 'mittel'
  return 'gering'
}

/**
 * Staffing need of a lead. One hue in three strengths: a low need is not
 * "bad", it is just less urgent. Honey marks the leads worth a call first.
 */
export const NEED_TONE: Record<NeedLevel, { bar: string; chip: string }> = {
  hoch: { bar: 'bg-petrol-700', chip: 'bg-honey-soft text-honey-ink' },
  mittel: { bar: 'bg-petrol-600/70', chip: 'bg-petrol-50 text-petrol-800' },
  gering: { bar: 'bg-petrol-300', chip: 'bg-linen-200 text-muted-foreground' },
  offen: { bar: 'bg-linen-300', chip: 'bg-linen-200 text-muted-foreground' },
}
