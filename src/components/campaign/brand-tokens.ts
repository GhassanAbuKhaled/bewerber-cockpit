/**
 * Colours, fonts and rules of the invented customer's brand, shared by the
 * landing page, the Cockpit and the creatives.
 */

export const BRAND = {
  moor: '#16362C',
  wiese: '#2F6B4E',
  wieseHell: '#5C9268',
  halm: '#DCE7C3',
  halmHell: '#EDF2E1',
  morgen: '#F2F5EF',
  papier: '#FBFCF9',
  grau: '#56645F',
  krone: '#C8432F',
  sonne: '#F3CDA8',
  display: "'Besley Variable', 'Iowan Old Style', Georgia, serif",
  sans: "'Figtree Variable', ui-sans-serif, system-ui, sans-serif",
} as const

/** Logo and picture belong to this one customer. Any other name gets a plain wordmark. */
export const BRAND_CUSTOMER = 'Haus Kranichwiese'

export function hasBrand(name: string | null | undefined): boolean {
  return name?.trim().toLowerCase() === BRAND_CUSTOMER.toLowerCase()
}

/** How far each layer travels with the scroll, back to front. 0: not at all. */
export const SCENE_DEPTHS = [0.32, 0.24, 0.16, 0.08, 0] as const
