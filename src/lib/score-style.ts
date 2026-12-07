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
