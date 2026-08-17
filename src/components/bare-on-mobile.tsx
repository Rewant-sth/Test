/**
 * Marker for routes that should fill the phone screen on their own. The header and footer
 * still render on tablet and up — they are only hidden at mobile widths, where the login
 * card is the entire task and surrounding chrome just pushes it off-centre.
 *
 * The hiding itself lives in globals.css. Deciding this in the page, rather than by
 * reading usePathname() in the root layout, is what keeps the layout free of request data:
 * the pathname of a route with dynamic segments is not known at build time, so reading it
 * there stopped every such route from prerendering.
 */
export function BareOnMobile() {
  return <span data-bare-on-mobile hidden />
}
