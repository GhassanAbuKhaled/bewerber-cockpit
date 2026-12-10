/**
 * Checks before the approval. Code checks what it can; a person ticks the
 * rest. The word list helps a person and does not replace a legal review.
 */
import type { CustomerData } from '@shared/customer-data.ts'

/**
 * Words a job ad must not use (AGG: age, gender, origin, religion, family).
 * Kept short on purpose: every hit is shown to a person, who decides.
 */
export const AGG_TERMS: Array<{ pattern: RegExp; grund: string }> = [
  { pattern: /\bjung(e|en|er|es)?\b/i, grund: 'Alter' },
  { pattern: /\bAlter\b/, grund: 'Alter' },
  { pattern: /\b\d{2}\s*(bis|-|–)\s*\d{2}\s*Jahre/i, grund: 'Alter' },
  { pattern: /jährige?[nr]?\b/i, grund: 'Alter' },
  { pattern: /\b(männlich|weiblich)\b/i, grund: 'Geschlecht' },
  { pattern: /Krankenschwester|\bSchwester\b/i, grund: 'Geschlecht' },
  { pattern: /Muttersprach/i, grund: 'Herkunft' },
  { pattern: /Herkunft|Nationalität|Hautfarbe/i, grund: 'Herkunft' },
  { pattern: /Religion|Konfession/i, grund: 'Religion' },
  { pattern: /Familienstand|\bledig\b|verheiratet/i, grund: 'Familienstand' },
]

export interface Finding {
  text: string
  wort: string
  grund: string
}

export function aggFindings(texts: string[]): Finding[] {
  return texts.flatMap((text) =>
    AGG_TERMS.flatMap(({ pattern, grund }) => {
      const match = pattern.exec(text)
      return match ? [{ text, wort: match[0], grund }] : []
    }),
  )
}

/** Every job title in the texts carries "(m/w/d)". */
export function missingMwd(titles: string[]): string[] {
  return titles.filter((title) => !/\(m\/w\/d\)/.test(title))
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Remarks made in confidence that turn up in a text meant for the public. */
export function confidentialLeaks(texts: string[], data: CustomerData): string[] {
  const secrets = data.felder
    .filter((field) => field.gruppe === 'Intern')
    .flatMap((field) => field.angaben.flatMap((entry) => [entry.anzeige, entry.zitat]))
    .map(normalise)
    .filter((secret) => secret.length >= 12)
  const all = normalise(texts.join(' \n '))
  return [...new Set(secrets.filter((secret) => all.includes(secret)))]
}
