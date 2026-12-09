/** The colour of each status on the page "Onboarding": the bars, the legend and the small bars on the tabs. */
import type { DisplayStatus } from '@/lib/customer-data'

export const BAR_TONE: Record<DisplayStatus, string> = {
  belegt: 'bg-moss',
  geklaert: 'bg-petrol-700',
  widerspruch: 'bg-honey',
  // Hatched: something is missing here.
  fehlt: 'bg-[repeating-linear-gradient(135deg,var(--honey)_0_4px,var(--honey-soft)_4px_8px)]',
  zitat_fehlt: 'bg-rust',
  leer: 'bg-linen-300',
}
