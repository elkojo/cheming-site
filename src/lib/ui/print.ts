// Export to PDF prints the desktop layout whatever screen it comes from. Charts and sketches drawn by script take
// their width from their box, so while printing they are drawn at their full (desktop) width instead.
let printing = false;

/** True between beforeprint and afterprint. */
export const isPrinting = (): boolean => printing;

/** Width for a chart drawn into `el`: the box width clamped to [min, max]; always `max` while printing. */
export function fitWidth(el: Element | null, min: number, max: number, fallback = max): number {
  if (printing) return max;
  return Math.max(min, Math.min(max, (el as HTMLElement | null)?.clientWidth || fallback));
}

/** Redraw at desktop width before printing, and back at screen width after. */
export function redrawForPrint(draw: () => void): void {
  addEventListener('beforeprint', () => { printing = true; draw(); });
  addEventListener('afterprint', () => { printing = false; draw(); });
}
