/** Colour classes per AI recommendation. Colour is never the only signal: the label is always written out too. */
import type { Recommendation } from './labels'

export const RECOMMENDATION_TONE: Record<Recommendation, { box: string; text: string }> = {
  einladen: { box: 'bg-pen-green text-white', text: 'text-pen-green' },
  pruefen: { box: 'bg-marker text-marker-ink', text: 'text-marker-ink' },
  absagen: { box: 'bg-pen-red text-white', text: 'text-pen-red' },
}

/** Edge colour of a list row. */
export function recommendationEdge(recommendation: string | null, scoringStatus: string): string {
  if (scoringStatus === 'pending') return 'border-l-marker'
  if (scoringStatus === 'failed') return 'border-l-muted-foreground/40'
  if (recommendation === 'einladen') return 'border-l-pen-green'
  if (recommendation === 'pruefen') return 'border-l-marker'
  if (recommendation === 'absagen') return 'border-l-pen-red'
  return 'border-l-border'
}

/**
 * Staffing need of a lead. A low need is not "bad", so it is grey, not red.
 * The label is always shown next to the number.
 */
export function needTone(score: number | null): { label: string; box: string; text: string; edge: string } {
  if (score === null) {
    return { label: 'Noch nicht bewertet', box: 'bg-muted text-muted-foreground', text: 'text-muted-foreground', edge: 'border-l-border' }
  }
  if (score >= 70) {
    return { label: 'Hoher Bedarf', box: 'bg-pen-green text-white', text: 'text-pen-green', edge: 'border-l-pen-green' }
  }
  if (score >= 40) {
    return { label: 'Mittlerer Bedarf', box: 'bg-marker text-marker-ink', text: 'text-marker-ink', edge: 'border-l-marker' }
  }
  return { label: 'Geringer Bedarf', box: 'bg-muted text-foreground', text: 'text-muted-foreground', edge: 'border-l-muted-foreground/40' }
}
