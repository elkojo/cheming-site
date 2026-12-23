// Steam: input checks and results of both parts, shared by the page (SteamCalc.astro) and the AI Connector.
import { atPT, PHASE_NAME, pressure, PROPS, saturated, show, temperature, UNITS, type Props } from '../calc/steam.ts';
import { findUnit, fromSI, toSI, type Unit } from '../calc/units.ts';
import { builder, type OutSpec, type ToolSpec } from './spec.ts';
import type { RunResult, Typed } from './types.ts';

export type Side = 'water' | 'steam' | 'evap' | 'one';
/** unit chosen for each property */
type PropUnit = (key: string) => string;
/** results as "water-rho", "steam-h", "evap-h", "one-cp"; a dash (NaN) for all of them when an input is invalid */
function properties(sides: Side[], vals: Partial<Record<Side, Props>> | undefined, bad: boolean, unit: PropUnit) {
  const out: RunResult['outputs'] = {};
  for (const w of sides) for (const p of PROPS) if (w !== 'evap' || p.evap)
    out[`${w}-${p.key}`] = !vals ? (bad ? NaN : undefined) : show(p, unit(p.key), w === 'evap' ? vals.steam![p.key] - vals.water![p.key] : vals[w]![p.key]);
  return out;
}
const attempt = <T>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } };

/** Saturated water and steam from the pressure or the temperature. `filled` = the other one. */
export function runSat(given: 'p' | 't', x: Typed, units: { p: string; t: string }, unit: PropUnit): RunResult {
  const other = given === 'p' ? 't' : 'p', pu = findUnit(pressure, units.p), tu = findUnit(temperature, units.t);
  const r = x === undefined || !Number.isFinite(x) ? undefined : attempt(() => (given === 'p' ? saturated('p', toSI(pu, x)) : saturated('T', toSI(tu, x))));
  const bad = x !== undefined && !r;
  // tiny residues from the rounded input (e.g. 0 bar (G) → 99.9743 °C → −1.7·10⁻¹¹ bar (G)) are shown as 0
  const snap = (v: number) => (Math.abs(v) < 1e-7 ? 0 : v);
  return { outputs: properties(['water', 'steam', 'evap'], r && { water: r.water, steam: r.steam }, bad, unit), invalid: { [given]: bad }, warnings: [],
    filled: { [other]: r ? snap(given === 'p' ? fromSI(tu, r.T) : fromSI(pu, r.p)) : bad ? NaN : undefined } };
}

/** Subcooled water, superheated steam or supercritical fluid at a pressure and a temperature. */
export function runPT(p: Typed, t: Typed, units: { p: string; t: string }, unit: PropUnit): RunResult {
  const tu = findUnit(temperature, units.t), P = p === undefined ? NaN : toSI(findUnit(pressure, units.p), p), T = t === undefined ? NaN : toSI(tu, t);
  // each input on its own: a value that can never be valid gets the red border
  const pBad = p !== undefined && !(P > 0 && P <= 1e8), tBad = t !== undefined && !(T >= 273.15 && T <= 1073.15), bad = pBad || tBad;
  const r = !bad && Number.isFinite(P) && Number.isFinite(T) ? attempt(() => atPT(P, T)) : undefined, none = bad ? '—' : undefined, sat = r && Number.isFinite(r.tsat);
  return { outputs: { state: r ? PHASE_NAME[r.phase] : none, tsat: sat ? fromSI(tu, r.tsat) : r ? '—' : none, dt: sat ? (T - r.tsat) / tu.f : r ? '—' : none, ...properties(['one'], r && { one: r.props }, bad, unit) },
    invalid: { p: pBad, t: tBad }, warnings: [] };
}

// ── inputs and results for links and the AI Connector ──
const LISTS: Record<string, Unit[]> = { p: pressure, t: temperature, ...Object.fromEntries(Object.entries(UNITS).map(([k, v]) => [`prop-${k}`, v.units])) };
const DEFAULTS: Record<string, string> = { p: 'bar (A)', t: '°C', ...Object.fromEntries(PROPS.map((p) => [`prop-${p.unit}`, p.def])) };
const { num, inferred, outUnit } = builder(LISTS, DEFAULTS);
const props = (w: Side, word: string): OutSpec[] => PROPS.filter((p) => w !== 'evap' || p.evap).map((p) => ({ key: `${w}-${p.key}`, label: `${word}${p.label}`, group: `prop-${p.unit}` }));
export const propUnits = (units: Record<string, string>): PropUnit => (key) => units[`prop-${PROPS.find((p) => p.key === key)!.unit}`] ?? PROPS.find((p) => p.key === key)!.def;
export const steamSpec: ToolSpec = {
  slug: 'steam', lists: LISTS, defaults: DEFAULTS, fixedAtm: true, main: ['steam-h', 'one-h'], none: 'Outside the range of IAPWS-IF97',
  about: 'Water and steam properties by IAPWS-IF97: saturated water and steam from the pressure or the temperature, or subcooled water, superheated steam and supercritical fluid from both. Pure water only; no wet steam of a given dryness.',
  words: 'water steam table saturation boiling point superheated subcooled enthalpy entropy density if97 iapws condensate',
  hint: 'Give p or T alone for saturation (0.00611657 bar a to 220.64 bar a, 0.01 to 373.946 °C), both for subcooled water or superheated steam (0 to 800 °C, up to 1 000 bar).',
  fields: [
    inferred('mode', (g) => (g.has('p') && g.has('t') ? 'pt' : g.has('t') ? 't' : 'p')),
    num('p', 'p', 'Pressure', 'p', { required: (_, g) => !g.has('t'), limits: 'above 0 absolute, within the range of the equations' }), num('T', 't', 'Temperature', 't', { required: (_, g) => !g.has('p'), limits: 'within the range of the equations' }),
  ],
  outUnits: [outUnit('unit-density', 'prop-rho', 'Density'), outUnit('unit-volume', 'prop-v', 'Specific volume'), outUnit('unit-enthalpy', 'prop-h', 'Enthalpy and internal energy'), outUnit('unit-entropy', 'prop-s', 'Entropy and heat capacities'), outUnit('unit-expansion', 'prop-beta', 'Expansion coefficient'), outUnit('unit-viscosity', 'prop-mu', 'Viscosity'), outUnit('unit-conductivity', 'prop-k', 'Thermal conductivity'), outUnit('unit-T', 't', 'Temperature'), outUnit('unit-p', 'p', 'Pressure')],
  outputs: [{ key: 'state', label: 'State' }, { key: 'p', label: 'Saturation pressure', group: 'p' }, { key: 't', label: 'Saturation temperature', group: 't' }, { key: 'tsat', label: 'Saturation temperature at p', group: 't' }, { key: 'dt', label: 'Superheat (+) or subcooling (-)', group: 't' },
    ...props('one', ''), ...props('water', 'Water, '), ...props('steam', 'Steam, '), ...props('evap', 'Evaporation, ')].map((o) => ('group' in o && o.group === 'prop-one' ? { key: o.key, label: o.label } : o)),
  run: (c, units, v) => (c.mode === 'pt' ? runPT(v.p, v.t, { p: units.p, t: units.t }, propUnits(units)) : runSat(c.mode as 'p', v[c.mode], { p: units.p, t: units.t }, propUnits(units))),
};
