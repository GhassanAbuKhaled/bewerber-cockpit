/**
 * The short application speaks to applicants with "du". The shared zod schema
 * and the Edge Functions answer with "Sie", and both stay untouched: this turns
 * their messages into the voice of the form. A message without a formal
 * pronoun passes through unchanged.
 */
const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  // Verbs first: "stimmen Sie" becomes "stimme", not "stimmen du".
  [/\bstimmen Sie\b/g, 'stimme'],
  [/\bversuchen Sie\b/g, 'versuche'],
  [/\bprüfen Sie\b/g, 'prüfe'],
  [/\bIhrer\b/g, 'deiner'],
  [/\bIhren\b/g, 'deinen'],
  [/\bIhrem\b/g, 'deinem'],
  [/\bIhre\b/g, 'deine'],
  [/\bIhr\b/g, 'dein'],
  [/\bSie\b/g, 'du'],
]

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export function informal(message: string): string {
  let text = message
  for (const [pattern, replacement] of RULES) {
    text = text.replace(pattern, (_match, offset: number, whole: string) => {
      const before = whole.slice(0, offset)
      const startsSentence = before === '' || /[.!?]\s+$/.test(before)
      return startsSentence ? capitalize(replacement) : replacement
    })
  }
  return text
}
