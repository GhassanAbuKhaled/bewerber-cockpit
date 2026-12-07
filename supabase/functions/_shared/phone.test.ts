import { describe, expect, it } from 'vitest'
import { normalizePhone } from './phone.ts'

describe('normalizePhone', () => {
  it.each([
    // German mobile numbers, the way people actually type them
    ['0171 3920011', '+491713920011'],
    ['01713920011', '+491713920011'],
    ['0171/3920011', '+491713920011'],
    ['0171-39 200 11', '+491713920011'],
    ['0171.392.0011', '+491713920011'],
    ['(0171) 3920011', '+491713920011'],
    ['  0176 04069011  ', '+4917604069011'],
    // Already international
    ['+49 171 3920011', '+491713920011'],
    ['+491713920011', '+491713920011'],
    ['0049 171 3920011', '+491713920011'],
    ['0049(0)1713920011', '+491713920011'],
    // "(0)" and a stray trunk zero after the country code
    ['+49 (0) 171 3920011', '+491713920011'],
    ['+49 0171 3920011', '+491713920011'],
    // Country code typed without plus
    ['49 171 3920011', '+491713920011'],
    // Landline
    ['040 66969123', '+494066969123'],
    ['030/23125 456', '+493023125456'],
    // Other countries keep their country code
    ['+43 660 1234567', '+436601234567'],
    ['0041 79 123 45 67', '+41791234567'],
  ])('normalises %j to %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected)
  })

  it.each([
    ['empty string', ''],
    ['only spaces', '   '],
    ['letters', 'ruf mich an'],
    ['number with letters', '0171 3920011 abends'],
    ['too short', '0171 39'],
    ['too long', '0171 392001100000000'],
    ['national number without leading zero', '171 3920011'],
    ['plus in the middle', '0171+3920011'],
    ['double plus', '++491713920011'],
    ['only a country code', '+49'],
    ['country code starting with zero', '+0171392001'],
  ])('rejects %s', (_label, input) => {
    expect(normalizePhone(input)).toBeNull()
  })

  it('rejects values that are not strings', () => {
    expect(normalizePhone(undefined as unknown as string)).toBeNull()
    expect(normalizePhone(1713920011 as unknown as string)).toBeNull()
  })

  it('is idempotent', () => {
    const once = normalizePhone('0171 3920011')!
    expect(normalizePhone(once)).toBe(once)
  })
})
