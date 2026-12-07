import { describe, expect, it } from 'vitest'
import { normalizePhone } from '@shared/phone.ts'
import { buildFirstContactMessage, buildWhatsAppLink } from './whatsapp'

const contact = {
  firstName: 'Anna',
  jobTitle: 'Pflegefachkraft (m/w/d) Intensivstation',
  clientName: 'Klinikum Möwenstein',
}

describe('buildFirstContactMessage', () => {
  it('contains first name, job and facility', () => {
    const message = buildFirstContactMessage(contact)
    expect(message).toContain('Hallo Anna,')
    expect(message).toContain('Pflegefachkraft (m/w/d) Intensivstation')
    expect(message).toContain('Klinikum Möwenstein')
  })

  it('trims stray spaces', () => {
    expect(buildFirstContactMessage({ ...contact, firstName: '  Anna ' })).toContain('Hallo Anna,')
  })
})

describe('buildWhatsAppLink', () => {
  it('builds a wa.me link without the plus sign', () => {
    const link = buildWhatsAppLink('+491713920011', 'Hallo')
    expect(link).toBe('https://wa.me/491713920011?text=Hallo')
  })

  it('encodes umlauts, line breaks and special characters', () => {
    const link = buildWhatsAppLink('+491713920011', buildFirstContactMessage(contact))!
    const url = new URL(link)
    expect(url.hostname).toBe('wa.me')
    expect(url.pathname).toBe('/491713920011')
    expect(link).not.toContain(' ')
    expect(link).not.toContain('\n')
    expect(url.searchParams.get('text')).toBe(buildFirstContactMessage(contact))
  })

  it('keeps "&" and "#" in the text from breaking the link', () => {
    const url = new URL(buildWhatsAppLink('+491713920011', 'Pflege & Betreuung #1 = gut?')!)
    expect(url.searchParams.get('text')).toBe('Pflege & Betreuung #1 = gut?')
  })

  it.each(['01713920011', '491713920011', '+49 171 3920011', '', '+49'])(
    'returns null for %j, which is not E.164',
    (phone) => {
      expect(buildWhatsAppLink(phone, 'Hallo')).toBeNull()
    },
  )

  it('works with whatever the phone normaliser produces', () => {
    const phone = normalizePhone('0171/39 200 11')!
    expect(buildWhatsAppLink(phone, 'Hallo')).toBe('https://wa.me/491713920011?text=Hallo')
  })
})
