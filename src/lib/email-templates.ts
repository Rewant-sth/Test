import { googleCalendarUrl, type CalendarEvent } from '@/lib/calendar'
import { siteName, siteUrl } from '@/lib/site'

/**
 * Email HTML, not web HTML. Constraints that shape everything below:
 * no external stylesheets, no <style> blocks worth trusting (Gmail strips much of it),
 * so every rule is inline; layout is a table because Outlook renders flex/grid as
 * nothing; and colours are literals because CSS variables do not survive the trip.
 */

const ACCENT = '#c81432'
const INK = '#18181b'
const MUTED = '#71717a'
const HAIRLINE = '#e4e4e7'

/** Text destined for an HTML attribute or body — user input reaches both. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function paragraphs(body: string): string {
  return body
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 14px;color:${INK};font-size:15px;line-height:1.65;">${escapeHtml(
          block
        ).replace(/\n/g, '<br />')}</p>`
    )
    .join('')
}

/**
 * `footerNote` is the small grey line under the card explaining why this arrived. It has
 * to change per template: telling an event registrant they wrote to the contact form is
 * both wrong and the kind of mismatch that gets mail reported as spam.
 */
function shell(
  bodyHtml: string,
  preheader: string,
  footerNote = `You are receiving this because a message was sent to ${siteName} from this address.`,
  /**
   * Trusted markup appended after the escaped note — currently only the unsubscribe link,
   * which belongs beside the explanation of why the mail arrived rather than buried in the
   * body. Separate from `footerNote` so the note itself keeps being escaped.
   */
  footerNoteHtml = ''
): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(siteName)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<!-- Preheader: the grey line an inbox shows next to the subject. Hidden in the body itself. -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;padding:24px 12px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid ${HAIRLINE};border-radius:12px;overflow:hidden;">
        <tr>
          <td style="background:${ACCENT};padding:18px 28px;">
            <!-- Logo and wordmark side by side in a table: most clients block images by
                 default, and the wordmark being real text keeps the header legible when
                 the mark does not load. The PNG is served from the site because SVG is
                 stripped by Gmail and Outlook. -->
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:10px;vertical-align:middle;">
                  <img
                    src="${siteUrl}/email-logo.png"
                    width="34"
                    height="34"
                    alt=""
                    style="display:block;width:34px;height:34px;border:0;border-radius:9px;background:#ffffff;"
                  />
                </td>
                <td style="vertical-align:middle;">
                  <span style="color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:19px;font-weight:600;letter-spacing:-0.01em;">
                    <span style="font-weight:700;">Ace</span>Loksewa
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            ${bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="border-top:1px solid ${HAIRLINE};padding:18px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            <p style="margin:0;color:${MUTED};font-size:12px;line-height:1.6;">
              ${escapeHtml(siteName)} — study materials and discussion for Nepal's Lok Sewa Aayog exams.<br />
              <a href="${siteUrl}" style="color:${ACCENT};text-decoration:none;">${escapeHtml(
                siteUrl.replace(/^https?:\/\//, '')
              )}</a>
            </p>
          </td>
        </tr>
      </table>
      <p style="max-width:560px;margin:14px auto 0;color:#a1a1aa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:1.6;text-align:center;">
        ${escapeHtml(footerNote)}${footerNoteHtml}
      </p>
    </td>
  </tr>
</table>
</body>
</html>`
}

/** Sent back to the visitor: confirms receipt and sets an expectation. */
export function contactAutoReply(message: string): { subject: string; text: string; html: string } {
  const subject = `We received your message — ${siteName}`

  const text = [
    'Thanks for getting in touch.',
    '',
    "We have received your message and someone will get back to you soon — usually within two working days.",
    '',
    'For reference, here is what you sent:',
    '',
    message
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n'),
    '',
    'There is no need to reply to this note — replying to it reaches us either way.',
    '',
    `— The ${siteName} team`,
    siteUrl,
  ].join('\n')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">Thanks for getting in touch</p>
    <p style="margin:0 0 14px;color:${INK};font-size:15px;line-height:1.65;">
      We have received your message and someone will get back to you soon — usually within two working days.
    </p>
    <p style="margin:0 0 8px;color:${MUTED};font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">Your message</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">
      <tr>
        <td style="border-left:3px solid ${HAIRLINE};padding:2px 0 2px 14px;">
          ${paragraphs(message)}
        </td>
      </tr>
    </table>
    <p style="margin:0 0 18px;color:${MUTED};font-size:14px;line-height:1.65;">
      In the meantime, the materials library and the discussion on each post are open to browse.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${ACCENT};border-radius:8px;">
          <a href="${siteUrl}/materials" style="display:inline-block;padding:11px 20px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">Browse materials</a>
        </td>
      </tr>
    </table>
    <p style="margin:22px 0 0;color:${MUTED};font-size:14px;line-height:1.65;">— The ${escapeHtml(
      siteName
    )} team</p>
  `,
    'We have your message and will get back to you soon.'
  )

  return { subject, text, html }
}

/** Sent to the site inbox: the actual enquiry, formatted to be read quickly. */
export function contactNotification(
  fromEmail: string,
  message: string
): { subject: string; text: string; html: string } {
  const subject = `New message from ${fromEmail}`

  const text = [message, '', `— sent from the contact form on ${siteUrl} by ${fromEmail}`].join('\n')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">New contact form message</p>
    <p style="margin:0 0 18px;color:${MUTED};font-size:14px;line-height:1.65;">
      From <a href="mailto:${escapeHtml(fromEmail)}" style="color:${ACCENT};text-decoration:none;">${escapeHtml(
        fromEmail
      )}</a> — reply to this email to answer them directly.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="border-left:3px solid ${ACCENT};padding:2px 0 2px 14px;">
          ${paragraphs(message)}
        </td>
      </tr>
    </table>
  `,
    message.slice(0, 120)
  )

  return { subject, text, html }
}

/** One label/value row in the event detail block. */
function detailRow(label: string, value: string, isLink = false): string {
  const safe = escapeHtml(value)
  const rendered = isLink
    ? `<a href="${safe}" style="color:${ACCENT};text-decoration:none;word-break:break-all;">${safe}</a>`
    : safe
  return `
    <tr>
      <td style="padding:7px 14px 7px 0;color:${MUTED};font-size:13px;line-height:1.5;white-space:nowrap;vertical-align:top;">${escapeHtml(
        label
      )}</td>
      <td style="padding:7px 0;color:${INK};font-size:14px;line-height:1.5;">${rendered}</td>
    </tr>`
}

function button(href: string, label: string): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${ACCENT};border-radius:8px;">
          <a href="${escapeHtml(href)}" style="display:inline-block;padding:11px 20px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(
            label
          )}</a>
        </td>
      </tr>
    </table>`
}

/**
 * Two buttons on one row. Side by side in a table rather than inline-block spans, because
 * Outlook drops the gap between inline-blocks and the two run together.
 */
function buttonPair(
  primary: { href: string; label: string },
  secondary: { href: string; label: string }
): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${ACCENT};border-radius:8px;">
          <a href="${escapeHtml(primary.href)}" style="display:inline-block;padding:11px 20px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(
            primary.label
          )}</a>
        </td>
        <td style="width:10px;"></td>
        <td style="border:1px solid ${HAIRLINE};border-radius:8px;">
          <a href="${escapeHtml(secondary.href)}" style="display:inline-block;padding:10px 19px;color:${INK};font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(
            secondary.label
          )}</a>
        </td>
      </tr>
    </table>`
}

export type EventEmailDetails = {
  title: string
  slug: string
  when: string
  where: string
  /** Only present for online events, and only ever sent to someone who registered. */
  joinUrl: string | null
  priceLabel: string
  paymentInstructions: string | null
  isPaid: boolean
  /**
   * What the Google Calendar button is built from, and what the caller attaches as the
   * `.ics` file — the same shape feeds both so the two can never describe different times.
   */
  calendar: CalendarEvent
}

/**
 * Sent the moment someone registers. This is the only place the joining link is
 * delivered — it is deliberately not on the public event page, so the address that
 * receives it is one that actually signed up.
 */
export function eventRegistrationEmail(
  name: string,
  event: EventEmailDetails
): { subject: string; text: string; html: string } {
  const subject = `You're registered — ${event.title}`
  const eventUrl = `${siteUrl}/events/${event.slug}`
  const googleUrl = googleCalendarUrl(event.calendar)

  const text = [
    `Hi ${name},`,
    '',
    `You are registered for ${event.title}.`,
    '',
    `When:  ${event.when}`,
    `Where: ${event.where}`,
    `Cost:  ${event.priceLabel}`,
    ...(event.joinUrl ? ['', `Joining link: ${event.joinUrl}`] : []),
    ...(event.paymentInstructions && !event.isPaid
      ? ['', 'Payment is still outstanding:', event.paymentInstructions]
      : []),
    '',
    `Event page: ${eventUrl}`,
    '',
    'Add it to your calendar:',
    `  Google Calendar: ${googleUrl}`,
    '  Apple Calendar / Outlook: open the event.ics file attached to this email.',
    '',
    'Keep this email — the joining link is not published on the site.',
    '',
    `— The ${siteName} team`,
  ].join('\n')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">You're registered</p>
    <p style="margin:0 0 18px;color:${INK};font-size:15px;line-height:1.65;">
      Hi ${escapeHtml(name)}, your spot at <strong>${escapeHtml(event.title)}</strong> is confirmed.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border-top:1px solid ${HAIRLINE};border-bottom:1px solid ${HAIRLINE};">
      ${detailRow('When', event.when)}
      ${detailRow('Where', event.where)}
      ${detailRow('Cost', event.priceLabel)}
      ${event.joinUrl ? detailRow('Joining link', event.joinUrl, true) : ''}
    </table>
    ${
      event.paymentInstructions && !event.isPaid
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:#fffbeb;border-radius:8px;">
             <tr><td style="padding:14px 16px;">
               <p style="margin:0 0 6px;color:#92400e;font-size:13px;font-weight:600;">Payment outstanding — ${escapeHtml(
                 event.priceLabel
               )}</p>
               ${paragraphs(event.paymentInstructions)}
             </td></tr>
           </table>`
        : ''
    }
    ${buttonPair(
      { href: googleUrl, label: 'Add to Google Calendar' },
      { href: eventUrl, label: 'View the event' }
    )}
    <p style="margin:14px 0 0;color:${MUTED};font-size:13px;line-height:1.65;">
      On iPhone, iPad or Mac, open the <strong>event.ics</strong> file attached to this email
      and tap Add — it goes straight into your Calendar app. The same file works in Outlook.
    </p>
    <p style="margin:14px 0 0;color:${MUTED};font-size:13px;line-height:1.65;">
      ${
        event.joinUrl
          ? 'Keep this email — the joining link is not published on the event page.'
          : 'Full details are on the event page above.'
      }
    </p>
  `,
    `Your spot at ${event.title} is confirmed.`,
    `You are receiving this because you registered for an event on ${siteName}.`
  )

  return { subject, text, html }
}

/** Sent once, after the event has finished, to everyone who registered. */
export function eventReviewRequestEmail(
  name: string,
  event: { title: string; slug: string }
): { subject: string; text: string; html: string } {
  const subject = `How was ${event.title}?`
  // The anchor puts the browser on the review form rather than the top of the page.
  const reviewUrl = `${siteUrl}/events/${event.slug}#feedback`

  const text = [
    `Hi ${name},`,
    '',
    `Thanks for coming to ${event.title}.`,
    '',
    'Would you leave a short review? A rating and a line about what worked helps us run',
    'the next one better, and helps the next person decide whether to come.',
    '',
    `Leave a review: ${reviewUrl}`,
    '',
    `— The ${siteName} team`,
  ].join('\n')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">How was it?</p>
    <p style="margin:0 0 14px;color:${INK};font-size:15px;line-height:1.65;">
      Hi ${escapeHtml(name)}, thanks for coming to <strong>${escapeHtml(event.title)}</strong>.
    </p>
    <p style="margin:0 0 20px;color:${INK};font-size:15px;line-height:1.65;">
      Would you leave a short review? A rating and a line about what worked helps us run the
      next one better — and helps the next person decide whether to come.
    </p>
    ${button(reviewUrl, 'Leave a review')}
    <p style="margin:22px 0 0;color:${MUTED};font-size:13px;line-height:1.65;">
      It takes about a minute, and only people who registered can review.
    </p>
  `,
    `Leave a quick review of ${event.title}.`,
    `You are receiving this because you registered for this event on ${siteName}.`
  )

  return { subject, text, html }
}

/**
 * Confirmed opt-in, step one. This is the only mail an unconfirmed address ever receives,
 * and it exists so that typing a stranger's address into the subscribe box signs up nobody.
 */
export function vacancySubscriptionConfirmEmail(confirmUrl: string): {
  subject: string
  text: string
  html: string
} {
  const subject = `Confirm your vacancy alerts — ${siteName}`

  const text = [
    'Almost there.',
    '',
    'Click the link below to start receiving alerts when the Public Service Commission publishes a new vacancy notice:',
    '',
    confirmUrl,
    '',
    'Alerts arrive only when something new is published — no digests, no newsletters.',
    '',
    'If you did not ask for this, ignore this message. Nothing will be sent to this address unless the link above is clicked.',
    '',
    `— The ${siteName} team`,
    siteUrl,
  ].join('\n')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">Confirm your vacancy alerts</p>
    <p style="margin:0 0 18px;color:${INK};font-size:15px;line-height:1.65;">
      One click and you are on the list. We will email you whenever the Public Service Commission
      publishes a new advertisement notice on psc.gov.np.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${ACCENT};border-radius:8px;">
          <a href="${confirmUrl}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">Confirm subscription</a>
        </td>
      </tr>
    </table>
    <p style="margin:18px 0 0;color:${MUTED};font-size:13px;line-height:1.65;">
      Button not working? Paste this into your browser:<br />
      <a href="${confirmUrl}" style="color:${ACCENT};text-decoration:none;word-break:break-all;">${escapeHtml(
        confirmUrl
      )}</a>
    </p>
    <p style="margin:18px 0 0;color:${MUTED};font-size:14px;line-height:1.65;">
      Did not ask for this? Ignore this message — nothing is sent to this address unless the link is clicked.
    </p>
  `,
    'One click to start receiving Lok Sewa vacancy alerts.',
    `You are receiving this because this address was entered on ${siteName} to request vacancy alerts.`
  )

  return { subject, text, html }
}

export type VacancyAlertNotice = {
  title: string
  /** Gemini's English rendering, or null until the translation queue reaches this notice. */
  titleEn: string | null
  /** Already formatted for display — Bikram Sambat where upstream provided it. */
  date: string | null
  fileUrl: string | null
}

/**
 * The alert itself, as a digest rather than one mail per notice.
 *
 * The commission sometimes publishes several notices on the same day, and three separate
 * emails inside a minute is what gets a sender marked as spam. One message listing all of
 * them is both kinder to read and safer for the sending domain.
 */
export function vacancyAlertEmail(
  notices: VacancyAlertNotice[],
  unsubscribeUrl: string
): { subject: string; text: string; html: string } {
  const subject =
    notices.length === 1
      ? `New Lok Sewa vacancy notice — ${siteName}`
      : `${notices.length} new Lok Sewa vacancy notices — ${siteName}`

  const text = [
    notices.length === 1
      ? 'The Public Service Commission has published a new advertisement notice:'
      : `The Public Service Commission has published ${notices.length} new advertisement notices:`,
    '',
    ...notices.flatMap((notice) => [
      notice.date ? `${notice.date} — ${notice.title}` : notice.title,
      // The Nepali title stays first and always: it is what the commission published, and
      // what a reader will match against the notice on psc.gov.np.
      ...(notice.titleEn ? [notice.titleEn] : []),
      ...(notice.fileUrl ? [notice.fileUrl] : []),
      '',
    ]),
    `See everything on ${siteUrl}/vacancies`,
    '',
    `To stop receiving these: ${unsubscribeUrl}`,
  ].join('\n')

  const rows = notices
    .map(
      (notice) => `
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid ${HAIRLINE};">
          ${
            notice.date
              ? `<p style="margin:0 0 6px;color:${MUTED};font-size:12px;font-weight:600;letter-spacing:0.02em;">${escapeHtml(
                  notice.date
                )}</p>`
              : ''
          }
          <p style="margin:0;color:${INK};font-size:15px;line-height:1.6;">${escapeHtml(notice.title)}</p>
          ${
            notice.titleEn
              ? `<p style="margin:6px 0 0;color:${MUTED};font-size:14px;line-height:1.55;">${escapeHtml(
                  notice.titleEn
                )}</p>`
              : ''
          }
          ${
            notice.fileUrl
              ? `<p style="margin:8px 0 0;"><a href="${encodeURI(
                  notice.fileUrl
                )}" style="color:${ACCENT};font-size:14px;font-weight:600;text-decoration:none;">Open the notice (PDF) &rarr;</a></p>`
              : ''
          }
        </td>
      </tr>`
    )
    .join('')

  const html = shell(
    `
    <p style="margin:0 0 14px;color:${INK};font-size:17px;font-weight:600;line-height:1.4;">
      ${notices.length === 1 ? 'A new vacancy notice is out' : `${notices.length} new vacancy notices are out`}
    </p>
    <p style="margin:0 0 6px;color:${INK};font-size:15px;line-height:1.65;">
      Published by the Public Service Commission (लोक सेवा आयोग) on psc.gov.np.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
      ${rows}
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${ACCENT};border-radius:8px;">
          <a href="${siteUrl}/vacancies" style="display:inline-block;padding:11px 20px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">See all notices</a>
        </td>
      </tr>
    </table>
    <p style="margin:22px 0 0;color:${MUTED};font-size:13px;line-height:1.65;">
      Dates are as published by the commission, in Bikram Sambat.
    </p>
  `,
    notices[0]?.title ?? 'A new Lok Sewa vacancy notice has been published.',
    // The reason line carries the unsubscribe link rather than repeating it in the body:
    // it is where readers look for it, and where filters look for it too.
    `You are receiving this because you confirmed vacancy alerts on ${siteName}.`,
    ` <a href="${unsubscribeUrl}" style="color:#a1a1aa;">Unsubscribe</a>.`
  )

  return { subject, text, html }
}
