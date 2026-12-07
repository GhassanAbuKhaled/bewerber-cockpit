/**
 * WhatsApp contact, stage 2 (PREPARED, NOT ACTIVE).
 *
 * Stage 1 opens a wa.me link in the recruiter's own WhatsApp (src/lib/whatsapp.ts).
 * Stage 2 would send the first message from the company's number through the
 * WhatsApp Business Cloud API. This file is the contract for that step; the
 * README section "WhatsApp Business API" explains what is needed to switch it on.
 *
 * Why it must run in an Edge Function and never in the browser:
 * the Cloud API access token is a secret (Supabase secret WHATSAPP_ACCESS_TOKEN).
 *
 * Rules of the Cloud API that shape this interface:
 *   - A business may start a conversation only with a pre-approved template.
 *     Free text is allowed only within 24 hours after the applicant wrote.
 *   - The applicant must have opted in to be contacted on WhatsApp.
 */

/** A template approved in the WhatsApp Manager, e.g. "bewerbung_erstkontakt". */
export interface WhatsAppTemplateMessage {
  /** Recipient in E.164, e.g. "+491713920011". */
  to: string
  templateName: string
  languageCode: 'de'
  /** Values for {{1}}, {{2}}, ... in the template body: first name, job, facility. */
  bodyParameters: string[]
}

export interface WhatsAppSendResult {
  /** Message id from Meta ("wamid..."), stored in messages for delivery status webhooks. */
  messageId: string
}

/** Implemented by the Cloud API client; faked in tests. */
export interface WhatsAppSender {
  sendTemplate(message: WhatsAppTemplateMessage): Promise<WhatsAppSendResult>
}

/**
 * Request the Cloud API expects:
 *   POST https://graph.facebook.com/v<version>/<WHATSAPP_PHONE_NUMBER_ID>/messages
 *   Authorization: Bearer <WHATSAPP_ACCESS_TOKEN>
 * Kept as a pure function so it can be unit-tested before any account exists.
 */
export function toCloudApiPayload(message: WhatsAppTemplateMessage) {
  return {
    messaging_product: 'whatsapp',
    to: message.to.replace(/^\+/, ''),
    type: 'template',
    template: {
      name: message.templateName,
      language: { code: message.languageCode },
      components: [
        {
          type: 'body',
          parameters: message.bodyParameters.map((text) => ({ type: 'text', text })),
        },
      ],
    },
  }
}
