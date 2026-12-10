/**
 * The campaign record: one per campaign, from the confirmed customer data of
 * step 3 to the approval of step 5. Every step writes into the same record.
 *
 * In the prototype the record lives in the browser (localStorage, see
 * store.ts). In production it would be one row of a table `campaigns` in
 * Supabase, with the same fields.
 */
import type { CustomerData } from '@shared/customer-data.ts'
import type { Decisions } from '@/lib/customer-data'
import { defaultAuswahl, type Auswahl } from './content'
import { confirmedFacts, quoteCandidates, type Fakten, type Zitat } from './facts'

export interface Testbewerbung {
  am: string
  name: string
  telefon: string
  email: string
  antworten: Record<string, string>
}

export interface Freigabe {
  von: string
  am: string
}

export type KampagnenStatus = 'entwurf' | 'pausiert_angelegt'

export const STATUS_TEXT: Record<KampagnenStatus, string> = {
  entwurf: 'Entwurf, wartet auf Freigabe',
  pausiert_angelegt: 'Kampagne pausiert angelegt (Demo)',
}

export interface Kampagne {
  id: string
  version: 1
  erstelltAm: string
  kunde: string
  stelle: string
  /** Step 3 as it was confirmed: what was read, and what a person decided. */
  schritt3: {
    daten: CustomerData
    entscheidungen: Decisions
    bestaetigt: { von: string; am: string }
  }
  /** Derived from step 3 once, so landing page and creatives read facts only. */
  fakten: Fakten
  zitate: Zitat[]
  /** Step 4: what a person picked. */
  auswahl: Auswahl
  /** Step 5: checks a person ticks by hand. */
  pruefung: { zitatFreigegeben: boolean }
  testbewerbungen: Testbewerbung[]
  status: KampagnenStatus
  freigabe: Freigabe | null
  verlauf: Array<{ am: string; von: string; was: string }>
}

export function createCampaign(
  data: CustomerData,
  decisions: Decisions,
  von: string,
  now: Date = new Date(),
  id: string = crypto.randomUUID().slice(0, 8),
): Kampagne {
  const fakten = confirmedFacts(data, decisions)
  const zitate = quoteCandidates(data, fakten)
  const am = now.toISOString()
  return {
    id,
    version: 1,
    erstelltAm: am,
    kunde: fakten.einrichtung_name?.werte[0] ?? 'Kunde ohne Namen',
    stelle: fakten.stelle_titel?.werte[0] ?? 'Stelle ohne Titel',
    schritt3: { daten: data, entscheidungen: decisions, bestaetigt: { von, am } },
    fakten,
    zitate,
    auswahl: defaultAuswahl(fakten, zitate),
    pruefung: { zitatFreigegeben: false },
    testbewerbungen: [],
    status: 'entwurf',
    freigabe: null,
    verlauf: [{ am, von, was: 'Kundendaten bestätigt, Landingpage und Creatives erzeugt' }],
  }
}

/** A sent form on the landing page, or the test button in the Cockpit: both land here. */
export function withTestApplication(kampagne: Kampagne, application: Testbewerbung, von: string): Kampagne {
  return {
    ...kampagne,
    testbewerbungen: [...kampagne.testbewerbungen, application],
    verlauf: [...kampagne.verlauf, { am: application.am, von, was: 'Testbewerbung eingegangen' }],
  }
}
