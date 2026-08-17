---
name: adsense-integration
description: Add or review Google AdSense integration on the loksewa-prep web app. Use when asked to "add ads", "integrate AdSense", "add an ad slot", "set up ads.txt", or "review ad placement/consent".
metadata:
  author: loksewa-prep
  version: "1.0.0"
---

# Google AdSense Integration

Guidance for adding and reviewing Google AdSense on this project. loksewa-prep is a web app (not mobile), so this skill covers AdSense only — not AdMob.

## Prerequisites checklist (verify before writing any ad code)

- [ ] Site is deployed to a real domain (AdSense will not approve `localhost`)
- [ ] A Privacy Policy page exists and discloses cookie/ad usage
- [ ] AdSense account is approved for the domain (`ca-pub-XXXXXXXXXXXXXXXX` is issued)
- [ ] `ads.txt` will be served at the domain root — required or revenue is blocked

If any of these are missing, say so and stop rather than wiring in placeholder ad code that won't actually serve ads.

## Implementation rules

1. **Load the AdSense script once, sitewide** — in the root layout/`<head>`, not per-page or per-component. Never duplicate the `adsbygoogle.js` script tag.
2. **Reserve space for every ad slot** (fixed `min-height`/aspect-ratio via CSS) before the ad loads, to prevent Cumulative Layout Shift (CLS). Never let an ad slot collapse to 0px pre-load.
3. **Lazy-load below-the-fold ad units** — don't let ad script block initial render or delay LCP. Above-the-fold ads should be minimal (at most one).
4. **One `ads.txt` file at the domain root**, containing the line Google gives you in the AdSense dashboard (format: `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`).
5. **Consent before personalized ads for EU/UK/CH visitors** — integrate a Google-certified CMP (or Google's Funding Choices) rather than showing personalized ads unconditionally. Non-personalized ads without consent are allowed but earn less.
6. **Never place ads where accidental clicks are likely** — not adjacent to navigation buttons, form submit buttons, or inside interactive quiz/exam UI. Google penalizes and can suspend accounts for accidental-click layouts.
7. **Don't gate core content behind ads** — e.g. no interstitials blocking access to practice questions mid-exam-flow; this hurts UX and can violate AdSense policy on incentivized/deceptive placement.
8. **Exclude exam-taking screens from ads entirely** — keep ads on content/browse pages (question banks, articles, results), not on active timed-test screens, to avoid distracting users and avoid accidental clicks during interaction.

## Review checklist (when asked to review existing ad code)

- Single script tag, loaded in root layout only
- Every `<ins class="adsbygoogle">` has a reserved-size wrapper
- `ads.txt` present and matches the AdSense-issued publisher ID
- No ads inside active exam/quiz-taking screens
- No ads within accidental-click distance of buttons/links
- Consent mechanism present for personalized ads in applicable regions
- No ad script blocking above-the-fold render
