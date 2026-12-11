/**
 * Who took part in an onboarding call, read from the transcript's list of
 * participants. No imports: the landing page bundle uses this file too.
 */

/** Speakers from the agency side, recognised by their role in the list of participants. */
const AGENCY_ROLE = /kundenbetreu|agentur|berat/i

export interface Participant {
  name: string
  rolle: string
  agentur: boolean
}

/** The people in "Teilnehmer: Maren Petersen (Pflegedienstleitung), Jonas Weber (Kundenbetreuer)". */
export function participantsOf(transcript: string): Participant[] {
  const line = transcript
    .split('\n')
    .map((candidate) => candidate.trim())
    .find((candidate) => /^teilnehmer(innen)?:/i.test(candidate))
  return (line?.replace(/^[^:]*:/, '').split(',') ?? []).flatMap((person) => {
    const match = /^\s*(.+?)\s*\((.+)\)\s*$/.exec(person)
    return match ? [{ name: match[1], rolle: match[2], agentur: AGENCY_ROLE.test(match[2]) }] : []
  })
}
