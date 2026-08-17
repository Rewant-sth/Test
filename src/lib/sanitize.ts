import sanitizeHtml from 'sanitize-html'

// sanitize-html parses with htmlparser2 rather than a DOM, so there is no jsdom in the
// tree. That matters beyond bundle size: jsdom's dependency chain require()s an ESM-only
// module, which throws ERR_REQUIRE_ESM in Vercel's Node runtime and 500'd every page that
// imported this file — while working fine locally.
const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'em', 's', 'u',
  'h1', 'h2', 'h3',
  'blockquote', 'ul', 'ol', 'li',
  'a', 'img',
  'code', 'pre', 'hr',
]

export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    // Scoped per tag rather than one flat list, so `src` cannot be smuggled onto an anchor.
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'title'],
      img: ['src', 'alt', 'title', 'width'],
    },
    // Blocks javascript: and data: URLs on links; data: stays allowed for inline images.
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https', 'data'] },
    disallowedTagsMode: 'discard',
  })
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
