/**
 * Comparison rule for a typed delete confirmation.
 *
 * Lives here, in a module with no 'use client' or 'use server' directive, precisely because
 * both sides need the real function: the dialog decides whether to enable its button, and
 * the server action re-checks the same string before it deletes anything. Importing it from
 * the client component instead would hand the server a client reference rather than code it
 * can run.
 *
 * Trimmed, case-folded, and with runs of whitespace collapsed. The point is to make an
 * admin read the name and type it out, not to fail them over a double space they cannot see
 * or a capital they happened to copy differently.
 */
export function normalizeConfirmation(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}
