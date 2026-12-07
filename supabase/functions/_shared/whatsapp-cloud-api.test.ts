import { describe, expect, it } from 'vitest'
import { toCloudApiPayload } from './whatsapp-cloud-api.ts'

describe('toCloudApiPayload', () => {
  it('builds the template request of the WhatsApp Cloud API', () => {
    const payload = toCloudApiPayload({
      to: '+491713920011',
      templateName: 'bewerbung_erstkontakt',
      languageCode: 'de',
      bodyParameters: ['Anna', 'Pflegefachkraft (m/w/d) Intensivstation', 'Klinikum Möwenstein'],
    })

    expect(payload).toEqual({
      messaging_product: 'whatsapp',
      to: '491713920011',
      type: 'template',
      template: {
        name: 'bewerbung_erstkontakt',
        language: { code: 'de' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Anna' },
              { type: 'text', text: 'Pflegefachkraft (m/w/d) Intensivstation' },
              { type: 'text', text: 'Klinikum Möwenstein' },
            ],
          },
        ],
      },
    })
  })
})
