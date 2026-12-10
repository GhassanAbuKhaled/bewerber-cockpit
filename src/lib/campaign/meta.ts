/**
 * What would go to the Meta Marketing API after the approval. The prototype
 * only shows it; nothing is sent.
 *
 * Field names follow the Marketing API (campaign, ad set, ad creative). Values
 * the record does not hold (ad account, page, budget, the city id, the image
 * hashes after upload) stay visible placeholders in angle brackets.
 */
import { creativeId, FORMATS, type AdCopy, type FormatId } from './content'
import { ANGLE_LABELS, type Angle } from './patterns'
import type { Kampagne } from './record'

/** Job ads run in Meta's special ad category "Employment": no age, gender or postcode targeting. */
export const META_RULES = {
  special_ad_categories: ['EMPLOYMENT'],
  special_ad_category_country: ['DE'],
  age_min: 18,
  age_max: 65,
  /** Smallest radius around a city in this category (assumption from Meta's help pages; check before use). */
  radius_km: 25,
} as const

export interface MetaInput {
  kampagne: Kampagne
  titel: string
  ort: string | null
  landingUrl: string
  ads: Array<{ angle: Angle; copy: AdCopy }>
}

export function creativeFileName(kunde: string, angle: Angle, format: FormatId): string {
  const slug = kunde
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const format_ = FORMATS.find((candidate) => candidate.id === format)!
  return `${slug}-${angle}-${format_.width}x${format_.height}.png`
}

export function metaPayload({ kampagne, titel, ort, landingUrl, ads }: MetaInput) {
  const chosen = new Set(kampagne.auswahl.creatives)
  return {
    campaign: {
      name: `${kampagne.kunde}, ${titel}`,
      objective: 'OUTCOME_TRAFFIC',
      status: 'PAUSED',
      buying_type: 'AUCTION',
      special_ad_categories: META_RULES.special_ad_categories,
      special_ad_category_country: META_RULES.special_ad_category_country,
    },
    ad_set: {
      name: ort ? `${ort}, Umkreis ${META_RULES.radius_km} km` : 'Umkreis',
      status: 'PAUSED',
      billing_event: 'IMPRESSIONS',
      optimization_goal: 'LANDING_PAGE_VIEWS',
      daily_budget: '<Tagesbudget laut Vertrag, in Cent>',
      targeting: {
        geo_locations: {
          cities: [
            {
              key: `<Meta-ID für ${ort ?? 'den Standort'}>`,
              radius: META_RULES.radius_km,
              distance_unit: 'kilometer',
            },
          ],
        },
        age_min: META_RULES.age_min,
        age_max: META_RULES.age_max,
      },
    },
    ads: ads.flatMap(({ angle, copy }) =>
      FORMATS.filter((format) => chosen.has(creativeId(angle, format.id))).map((format) => ({
        name: `${ANGLE_LABELS[angle]}, ${format.label}`,
        status: 'PAUSED',
        creative: {
          object_story_spec: {
            page_id: '<Facebook-Seite des Kunden>',
            link_data: {
              link: landingUrl,
              message: copy.primary.text,
              name: copy.headline.text,
              call_to_action: { type: 'APPLY_NOW', value: { link: landingUrl } },
              image_hash: `<nach Upload von ${creativeFileName(kampagne.kunde, angle, format.id)}>`,
            },
          },
        },
      })),
    ),
  }
}
