/**
 * Phone number normalisation to E.164 (e.g. "+491713920011").
 *
 * Applicants type their number in many shapes ("0171/39 200 11",
 * "+49 (0)171 ..."). WhatsApp links and the database need exactly one.
 * Shared by the browser form and the Edge Function, so both agree.
 */

const E164 = /^\+[1-9]\d{6,14}$/
const ALLOWED_CHARACTERS = /^[\d+\s()./-]+$/

const GERMANY = '49'
// National significant number (without the leading 0) of German lines.
const GERMAN_MIN_DIGITS = 7
const GERMAN_MAX_DIGITS = 12

/**
 * Returns the number in E.164, or null when it cannot be a valid number.
 * Numbers without a country code are read as German numbers.
 */
export function normalizePhone(input: string): string | null {
  if (typeof input !== 'string') return null

  // "+49 (0) 171 ..." – the "(0)" is only dialled inside the country.
  let value = input.trim().replace(/\(\s*0\s*\)/g, '')
  if (value === '' || !ALLOWED_CHARACTERS.test(value)) return null

  // A plus sign is only valid as the very first character.
  if (value.lastIndexOf('+') > 0) return null

  const hasPlus = value.startsWith('+')
  value = value.replace(/\D/g, '')

  let digits: string
  if (hasPlus) {
    digits = value
  } else if (value.startsWith('00')) {
    digits = value.slice(2) // 0049 ... → 49 ...
  } else if (value.startsWith('0')) {
    digits = GERMANY + value.slice(1) // 0171 ... → 49171 ...
  } else if (value.startsWith(GERMANY) && value.length >= GERMANY.length + 10) {
    digits = value // "49 171 ..." typed without the plus
  } else {
    return null
  }

  if (digits.startsWith(GERMANY)) {
    // "+49 0171 ..." – drop the trunk zero that slipped in after the country code.
    let national = digits.slice(GERMANY.length)
    if (national.startsWith('0')) national = national.slice(1)
    if (national.length < GERMAN_MIN_DIGITS || national.length > GERMAN_MAX_DIGITS) return null
    digits = GERMANY + national
  }

  const e164 = `+${digits}`
  return E164.test(e164) ? e164 : null
}
