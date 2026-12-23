// Filled-in links: cheming.site/drum/#orientation=vertical&D=2.5 m&L=8 m&HLL=6 m&Q=50 m3/h
// Everything after "#" stays in the browser. Strict on purpose: whatever is unclear (no unit, pressure without gauge or
// absolute, a comma in a number, an unknown name) is left out and reported, never guessed.
import { findUnit, fromSI, toSI } from '../calc/units.ts';
import type { Choice, Choices, Num, ToolSpec } from './spec.ts';

// ── units as people and AIs type them ──
const SUPS: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const norm = (t: string) => t.trim().replace(/\s([ag])$/, (_, x: string) => `(${x.toUpperCase()})`).replace(/[⁰¹²³⁴-⁹]/g, (c) => SUPS[c]).replace(/\((?![AG]\))[^)]*\)/g, '').replace(/[\s°^Δ]/g, '')
  .replace(/μ/g, 'µ').replace(/[*⋅]/g, '·').replace(/^deg(?=[CFKR])/, '').replace(/\/hr\b/, '/h').replace(/\blb(?=\/|$)/, 'lbm');

/** Finds the label of a typed unit in a list: "m3/h" → "m³/h", "bara" → "bar (A)", "C" → "°C (Celsius)". */
export function matchUnit(text: string, list: string[]): { unit?: string; problem?: string } {
  const raw = text.trim();
  if (list.includes(raw)) return { unit: raw };
  const t = norm(raw);
  if (!t) return { problem: 'the unit is missing' };
  const only = (hits: string[]) => (hits.length === 1 ? hits[0] : undefined);
  const abbreviated = /[ag]$/.test(t) ? `${t.slice(0, -1)}(${t.slice(-1).toUpperCase()})` : t;   // bara, psig
  const exact = only(list.filter((l) => norm(l) === t)) ?? only(list.filter((l) => norm(l) === abbreviated));
  if (exact) return { unit: exact };
  if (list.some((l) => norm(l) === `${t}(G)`)) return { problem: 'state gauge (G) or absolute (A) pressure' };
  // other capitals only when all letters are alike ("M3/H", "mpa(a)"), so mPa is never taken for MPa
  if (t === t.toLowerCase() || t === t.toUpperCase()) {
    const loose = only(list.filter((l) => [t, abbreviated].some((x) => norm(l).toLowerCase() === x.toLowerCase())));
    if (loose) return { unit: loose };
  }
  return { problem: 'the unit is not in the list of this tool' };
}

const plain = (x: number) => String(Number(x.toPrecision(12)));

export interface LinkInputs {
  choices: Choices;
  /** text for each input field, in the unit given in `units`; a field that is missing here stays empty */
  values: Record<string, string>;
  /** unit label per unit group */
  units: Record<string, string>;
  /** what the link gave but the tool could not use */
  problems: string[];
  /** options and settings the link did not give, left as the page shows them */
  defaults: string[];
}

/** Reads the part after "#". Undefined = not a filled-in link (empty, or a jump to a section). */
export function parseLink(spec: ToolSpec, hash: string): LinkInputs | undefined {
  const text = hash.replace(/^#/, '');
  if (!text.includes('=')) return undefined;
  const given = new Map<string, string>(), problems: string[] = [];
  const names = new Set([...spec.fields, ...spec.outUnits].map((f) => f.name.toLowerCase()).filter(Boolean));
  if (spec.to) names.add('to');
  let unknown = 0;
  for (const [k, v] of new URLSearchParams(text)) {
    const n = k.trim().toLowerCase();
    if (!names.has(n)) unknown++;
    else if (given.has(n)) problems.push(`${k.trim()}: given twice, the first one is used`);
    else given.set(n, v.trim());
  }
  if (unknown) problems.push(unknown === 1 ? 'One entry of the link is unknown to this tool' : `${unknown} entries of the link are unknown to this tool`);

  const r: LinkInputs = { choices: {}, values: {}, units: {}, problems, defaults: [] };
  const take = (name: string) => { const v = given.get(name.toLowerCase()); return v === '' ? undefined : v; };
  const choices = spec.fields.filter((f): f is Choice => f.kind === 'choice' && !f.infer), numbers = spec.fields.filter((f): f is Num => f.kind === 'number');
  const optionsOf = (f: Choice) => f.optionsFor?.(r.choices) ?? f.options;
  /** the option a text stands for: its value or its label, in any capitals */
  const hitOf = (f: Choice, v: string | undefined) => (v === undefined ? undefined : f.open ? f.open.find(v).value : optionsOf(f).find((o) => [o.value, o.label].some((x) => x.toLowerCase() === v.toLowerCase()))?.value);
  for (const f of choices) {
    const opts = optionsOf(f);
    r.choices[f.key] = hitOf(f, take(f.name)) ?? (f.optionsFor && !opts.some((o) => o.value === f.default) ? opts[0].value : f.default);
  }
  const givenKeys = new Set(spec.fields.filter((f) => f.name && take(f.name) !== undefined).map((f) => f.key));
  for (const f of spec.fields) if (f.kind === 'choice' && f.infer) r.choices[f.key] = f.infer(givenKeys, r.choices);
  for (const f of choices) {
    const v = take(f.name), used = !f.when || f.when(r.choices), shown = optionsOf(f).find((o) => o.value === r.choices[f.key])?.label;
    if (v !== undefined && hitOf(f, v) === undefined) problems.push(`${f.label}: ${f.open ? f.open.find(v).problem : f.optionsFor ? `not available here (there is ${optionsOf(f).map((o) => o.label).join(', ')})` : 'the option is not known'}${shown ? `, "${shown}" is set` : ''}`);
    else if (v !== undefined && !used) problems.push(`${f.label}: ${f.unused ?? 'not used with the chosen options'}`);
    else if (v === undefined && used) { if (shown) r.defaults.push(`${f.label}: ${shown}`); else problems.push(`${f.label}: missing`); }
  }
  // units asked for the results come first: inputs of the same group are converted to them
  for (const o of spec.outUnits) {
    const v = take(o.name);
    if (v === undefined) continue;
    const { unit } = matchUnit(v, o.units);
    if (unit) for (const g of [o.group, ...(o.also ?? [])]) r.units[g] = unit; else problems.push(`${o.label}: the result unit is not in the list, ${o.default} is shown`);
  }
  // what was given first: it sets the unit of its group, the defaults follow
  for (const f of [...numbers.filter((x) => givenKeys.has(x.key)), ...numbers.filter((x) => !givenKeys.has(x.key))]) {
    const def = typeof f.default === 'function' ? f.default(r.choices) : f.default;
    const v = take(f.name) ?? (def !== undefined && (!f.when || f.when(r.choices)) && (f.defaultWhen?.(r.choices) ?? true) ? def : undefined);
    if (v === undefined) continue;
    const bad = (why: string) => { problems.push(`${f.label}: ${why}; left empty`); };
    if (f.when && !f.when(r.choices)) { problems.push(`${f.label}: ${f.unused ?? 'not used with the chosen options'}`); continue; }
    if (take(f.name) === undefined && (f.defaultMatters?.(r.choices) ?? true)) r.defaults.push(`${f.label}: ${v}${f.unitOptional && f.units ? ` ${f.units(r.choices)[0]}` : ''}`);
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?![\d.,])\s*(.*)$/i.exec(v.replace(/^\u2212/, '-'));
    if (!m) { bad('not a plain number with a decimal point'); continue; }
    const list = f.units?.(r.choices), x = Number(m[1]);
    if (!list) { if (m[2]) bad('must be a number without a unit'); else r.values[f.key] = m[1]; continue; }
    if (f.unitOptional && !m[2]) { r.values[f.key] = m[1]; continue; }
    const { unit, problem } = matchUnit(m[2], list);
    if (!unit) { bad(problem!); continue; }
    const group = f.unitGroup ?? f.key, set = r.units[group];
    if (set === undefined || set === unit) { r.units[group] = unit; r.values[f.key] = m[1]; }
    else {
      // one unit per group on the page: convert to the unit of the first value
      const us = spec.lists[group];
      r.values[f.key] = plain(fromSI(findUnit(us, set), toSI(findUnit(us, unit), x)));
    }
  }
  if (spec.to && r.choices.quantity) {
    const v = take('to'), m = matchUnit(v ?? '', spec.to(r.choices));
    if (m.unit) r.units.to = m.unit; else problems.push(`Unit of the result: ${v === undefined ? 'missing' : m.problem}`);
  }
  return r;
}

/** Writes a filled-in link from name → text ("D" → "2.5 m"). */
export function buildLink(slug: string, entries: Record<string, string>, site = 'https://cheming.site'): string {
  // brackets encoded too: they would end a link in Markdown
  const enc = (t: string) => encodeURIComponent(t).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'));
  return `${site}/${slug}/#${Object.entries(entries).map(([k, v]) => `${enc(k)}=${enc(v)}`).join('&')}`;
}
