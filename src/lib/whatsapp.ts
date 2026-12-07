/**
 * WhatsApp contact, stage 1: a wa.me link with a prefilled text.
 *
 * The recruiter's own WhatsApp opens with the message ready to send. Nothing
 * is sent automatically and no WhatsApp API or token is involved.
 *
 * Stage 2 (WhatsApp Business Cloud API with approved templates) is prepared as
 * an interface in supabase/functions/_shared/whatsapp-cloud-api.ts and
 * described in the README.
 */

const E164 = /^\+[1-9]\d{6,14}$/

export interface FirstContact {
  firstName: string
  jobTitle: string
  clientName: string
}

/** The prefilled first message: first name, job and facility. */
export function buildFirstContactMessage({ firstName, jobTitle, clientName }: FirstContact): string {
  return (
    `Hallo ${firstName.trim()}, vielen Dank für Ihre Bewerbung als ${jobTitle.trim()}. ` +
    `Wann passt Ihnen ein kurzes Telefonat?\n\nViele Grüße\n${clientName.trim()}`
  )
}

/**
 * https://wa.me/<number>?text=<message>
 * wa.me wants the number in international format without "+", spaces or zeros
 * in front. Returns null unless the number is valid E.164.
 */
export function buildWhatsAppLink(phoneE164: string, message: string): string | null {
  if (!E164.test(phoneE164)) return null
  return `https://wa.me/${phoneE164.slice(1)}?text=${encodeURIComponent(message)}`
}
