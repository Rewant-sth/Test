/**
 * Minimal Resend client.
 *
 * Their REST API is a single POST, so a fetch wrapper avoids pulling in an SDK — and
 * keeps the failure surface small enough to reason about. Server-only: RESEND_API_KEY
 * has no NEXT_PUBLIC_ prefix, so importing this from a client component would break
 * the build rather than leak the key.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

/** Where site mail is delivered. */
export const contactInbox = process.env.CONTACT_TO_EMAIL ?? 'info@aceloksewa.com'

/**
 * Sending domain, verified in Resend. A subdomain keeps these records clear of the root
 * domain's Cloudflare Email Routing SPF, which is what makes info@ reachable at all.
 */
export const contactSender =
  process.env.CONTACT_FROM_EMAIL ?? 'AceLoksewa <contact@no-reply.aceloksewa.com>'

export type SendEmailInput = {
  to: string
  subject: string
  /** Always send a text part: it is the fallback for clients that refuse HTML, and a
   *  message with no text alternative scores worse with spam filters. */
  text: string
  html?: string
  replyTo?: string
  attachments?: EmailAttachment[]
}

export type EmailAttachment = {
  filename: string
  /** Raw file contents; base64-encoded here, since that is what the REST API takes. */
  content: string
  /**
   * Worth setting explicitly. Resend guesses from the extension, and a calendar invite
   * that arrives as application/octet-stream is a file Apple Mail offers to download
   * rather than an event it offers to add.
   */
  contentType?: string
}

export type SendEmailResult = { ok: true; id: string } | { ok: false; error: string }

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY)
}

export async function sendEmail({
  to,
  subject,
  text,
  html,
  replyTo,
  attachments,
}: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return { ok: false, error: 'RESEND_API_KEY is not set' }
  }

  let response: Response
  try {
    response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: contactSender,
        to: [to],
        subject,
        text,
        ...(html ? { html } : {}),
        // snake_case throughout: these are REST field names, not the SDK's camelCase ones.
        reply_to: replyTo,
        ...(attachments?.length
          ? {
              attachments: attachments.map(({ filename, content, contentType }) => ({
                filename,
                content,
                ...(contentType ? { content_type: contentType } : {}),
              })),
            }
          : {}),
      }),
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }

  if (!response.ok) {
    // Resend returns { statusCode, name, message }; fall back to the status line if the
    // body is not JSON, which is what a gateway error looks like.
    let detail = `Resend responded ${response.status}`
    try {
      const body = (await response.json()) as { message?: string; name?: string }
      if (body.message) detail = body.message
    } catch {
      // keep the status-line fallback
    }
    return { ok: false, error: detail }
  }

  const body = (await response.json()) as { id?: string }
  return { ok: true, id: body.id ?? 'unknown' }
}
