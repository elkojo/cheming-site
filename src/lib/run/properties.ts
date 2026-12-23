// Properties: constants and temperature-dependent properties of one component, shared by the page (PropertiesCalc.astro)
// and the AI Connector.
import { byName, search, temperature, type Compound } from '../calc/properties.ts';
import { atT, CONST_ROWS, constOut, TEMP_ROWS, tempOut, UNIT_LISTS, type Out } from '../calc/properties-view.ts';
import { findUnit, toSI } from '../calc/units.ts';
import { always, builder, type Choice, type ToolSpec } from './spec.ts';
import { plainText, type RunResult, type Typed } from './types.ts';

/** Finds a component by its exact name, formula or CAS number; otherwise names the nearest ones. */
export function findCompound(text: string): { value?: string; problem?: string } {
  const t = text.trim().toLowerCase(), all = search(text, 500), exact = all.filter((c) => c.n.toLowerCase() === t);
  const same = exact.length ? exact : all.filter((c) => c.cas === text.trim() || c.f?.toLowerCase() === t);
  if (same.length === 1) return { value: same[0].n };
  const list = (same.length ? same : all).slice(0, 8).map((c) => c.n).join('; ');
  return { problem: same.length ? `several components have this formula, give the name: ${list}` : list && t ? `not in the list; similar: ${list}` : 'not in the list of the tool' };
}

export interface PropertiesRun { consts: Record<string, Out>; temps: Record<string, Out>; tBad: boolean }
/** unit(key) = unit chosen for a row */
export function runProperties(c: Compound | undefined, t: Typed, tUnit: string, unit: (key: string) => string): PropertiesRun {
  const T = t === undefined || !Number.isFinite(t) ? NaN : toSI(findUnit(temperature, tUnit), t), tBad = t !== undefined && !(T > 0);
  const at = c && T > 0 ? atT(c, T) : undefined;
  return { tBad, consts: Object.fromEntries(CONST_ROWS.map((r) => [r.key, constOut(c, r, unit(r.key))])),
    temps: Object.fromEntries(TEMP_ROWS.map((r) => [r.key, !c ? { v: '' } : at ? tempOut(c, at[r.key], r, unit(r.key), tUnit) : { v: tBad ? '—' : '' }])) };
}

// ── inputs and results for links and the AI Connector ──
const ROWS = [...CONST_ROWS, ...TEMP_ROWS];
/** unit group of a row; the reference temperature has its own */
export const groupOf = (key: string) => ROWS.find((r) => r.key === key)!.kind;
const LISTS = { ...UNIT_LISTS, Tref: temperature }, DEFAULTS: Record<string, string> = { ...Object.fromEntries(ROWS.map((r) => [r.kind, r.def])), Tref: '°C' };
const { num, outUnit } = builder(LISTS, DEFAULTS);
export const rowUnit = (units: Record<string, string>) => (key: string) => units[groupOf(key)] ?? ROWS.find((r) => r.key === key)!.def;
const component: Choice = { kind: 'choice', name: 'component', key: 'component', label: 'Component', options: [], default: '', required: always,
  open: { say: 'Name as in the list of the tool, formula or CAS number, for example Methane, CH4 or 74-82-8; one component per run', find: findCompound } };
export const propertiesSpec: ToolSpec = {
  slug: 'properties', lists: LISTS, defaults: DEFAULTS, main: ['MW'],
  about: 'Physical properties of 469 pure components: molar mass, freezing, boiling and critical data, acentric factor, heats of vaporization and formation, and at a temperature the ideal-gas heat capacity, vapour pressure, liquid viscosity and density, each with its source. No mixtures; water and steam in detail: steam.',
  words: 'physical property data component compound chemical boiling point critical temperature pressure acentric molecular weight molar mass vapour pressure viscosity density heat capacity heat of vaporization antoine',
  hint: 'T is needed only for heat capacity, vapour pressure, viscosity and density. Pass on the source of a value and any note on its range.',
  fields: [component, num('T', 'T', 'Reference temperature', 'Tref', { limits: 'above absolute zero' })],
  outUnits: [outUnit('unit-temperature', 'T', 'Freezing, boiling and critical temperature'), outUnit('unit-pressure', 'p', 'Critical and vapour pressure'), outUnit('unit-energy', 'E', 'Heats of vaporization and formation'), outUnit('unit-molar-volume', 'Vm', 'Critical volume'), outUnit('unit-heat-capacity', 'cp', 'Heat capacity'), outUnit('unit-viscosity', 'mu', 'Liquid viscosity'), outUnit('unit-density', 'rho', 'Liquid density')],
  outputs: [],
  run: (c, units, v): RunResult => {
    const unit = rowUnit(units), x = byName(c.component)!, r = runProperties(x, v.T, units.Tref, unit), lines: NonNullable<RunResult['lines']> = [], none: string[] = [], warnings: string[] = [];
    const add = (rows: { key: string; label: string }[], outs: Record<string, Out>) => {
      for (const { key, label } of rows) {
        const o = outs[key], u = unit(key);
        if (o.v === '') continue;
        if (o.warn) warnings.push(`${label}: ${o.note}`);
        if (o.v === '—') { none.push(label); continue; }
        lines.push({ label: `${label.replace('T_b', 'Tb')}:`, value: plainText([o.v, u === '–' ? '' : u, `(${[o.src?.label, o.warn ? '' : o.note].filter(Boolean).join('; ')})`].filter(Boolean).join(' ')) });
      }
    };
    add(CONST_ROWS, r.consts); add(TEMP_ROWS, r.temps);
    if (none.length) lines.push({ label: 'No value for:', value: none.join(', ') });
    return { outputs: { MW: x.n }, invalid: { T: r.tBad }, warnings, lines: [{ label: 'Component:', value: [x.n, x.f, x.cas && `CAS ${x.cas}`].filter(Boolean).join(', ') }, ...lines] };
  },
};
