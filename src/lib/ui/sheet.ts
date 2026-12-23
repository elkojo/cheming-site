// Page side of the shared run code (src/lib/run): reads the input fields, shows a result, fills the page from a link.
import { fmt, fmtIn, typed, type RunResult, type Values } from '../run/types';

/** key of an input field; the fittings are numbered */
const keyOf = (el: HTMLInputElement) => el.dataset.k ?? `fit${el.dataset.fit}`;
const fields = (root: ParentNode) => [...root.querySelectorAll<HTMLInputElement>('input[data-k], input[data-fit]')];
export const readInputs = (root: ParentNode): Values => Object.fromEntries(fields(root).map((el) => [keyOf(el), typed(el.value)]));

/** Marks invalid inputs, fills calculated fields and writes the results. */
export function showRun(root: ParentNode, r: RunResult, format = fmt): void {
  for (const el of fields(root)) {
    const k = keyOf(el);
    if (k in r.invalid) el.toggleAttribute('aria-invalid', r.invalid[k]);
    if (r.filled && k in r.filled) { const v = r.filled[k]; el.removeAttribute('aria-invalid'); el.value = v === undefined ? '' : format === fmt ? fmtIn(v) : format(v); }
  }
  for (const o of root.querySelectorAll<HTMLOutputElement>('output[data-o]')) {
    const k = o.dataset.o!, v = r.outputs[k];
    if (k in r.outputs) o.textContent = typeof v === 'number' ? format(v) : v ?? '';
  }
}
/** warnings under their step */
export const showWarnings = (root: ParentNode, by: Record<string, string[]> = {}) => { for (const el of root.querySelectorAll<HTMLElement>('[data-warn]')) el.innerHTML = list(by[el.dataset.warn!] ?? []); };
export const list = (items: string[]) => items.map((x) => `<li>${x}</li>`).join('');

/** Sets the unit of every category (selectors and unit texts) and all input fields. */
export function fillSheet<C extends string>(root: ParentNode, units: Record<C, string>, defaults: Record<C, string>, link: { units: Record<string, string>; values: Record<string, string> }, short = (label: string) => label): void {
  for (const c of Object.keys(units) as C[]) {
    units[c] = link.units[c] ?? defaults[c];
    for (const s of root.querySelectorAll<HTMLSelectElement>(`select[data-cat="${c}"]`)) s.value = units[c];
    for (const s of root.querySelectorAll<HTMLElement>(`[data-ut="${c}"]`)) s.textContent = short(units[c]);
  }
  fillInputs(root, link);
}
type Link = { units: Record<string, string>; values: Record<string, string> };
const fillInputs = (root: ParentNode, link: Link) => { for (const el of fields(root)) el.value = link.values[keyOf(el)] ?? ''; };

/** The same for pages where every row has its own unit selector. */
const rowUnit = (root: ParentNode, k: string) => root.querySelector<HTMLSelectElement>(`select[data-u="${k}"]`);
export const readUnits = (root: ParentNode, defaults: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(defaults).map(([k, u]) => [k, rowUnit(root, k)?.value ?? u]));
export function fillRows(root: ParentNode, defaults: Record<string, string>, link: Link): void {
  for (const [k, u] of Object.entries(defaults)) { const s = rowUnit(root, k); if (s) s.value = link.units[k] ?? u; }
  fillInputs(root, link);
}
