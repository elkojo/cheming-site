// Humidity: input checks, results and warnings, shared by the page (HumidityCalc.astro) and the AI Connector.
import { checks, dewAtPressure, elevationFromP, KNOWNS, pFromElevation, PwFrom, solve, uncertainty, type Known, type Result, type WetMode } from '../calc/humidity.ts';
import { gasFromCompound, PRESETS, usableCompounds, type GasModel } from '../calc/humidity-gases.ts';
import { HU_DEFAULT_UNITS, HU_UNITS, unitOf, type HuCat } from '../calc/humidity-units.ts';
import { findCompound } from './properties.ts';
import { toSI, type Unit } from '../calc/units.ts';
import { always, builder, is, labels, type Choice, type Choices, type ToolSpec } from './spec.ts';
import { sheet, type RunResult, type Values } from './types.ts';

// unit category of each field (undefined = fixed unit)
export const HU_CAT: Record<string, HuCat | undefined> = {
  T: 'temp', uT: 'dtemp', P: 'p', z: 'elev', RH: undefined, RHi: undefined, Tdf: 'temp', Td: 'temp', Tw: 'temp', A: 'A', x: 'x', q: 'x',
  h: 'h', ppmv: 'ppm', ppmvw: 'ppm', ppmw: 'ppm', Pw: 'pw', es: 'pw', Pws: 'pw', rho: 'rho', vHumid: 'v', vDry: 'v', f: undefined, Z: undefined,
  P2: 'p', Pw2: 'pw', Td2: 'temp', Tdf2: 'temp',
};
export const DTEMP: Record<string, string> = { '°C': 'Δ°C', '°F': 'Δ°F', K: 'ΔK', '°R': 'Δ°R' };
/** unit of the uncertainty of the given value */
export const uvUnit = (known: string, units: Record<HuCat, string>): Unit => { const c = HU_CAT[known]; return !c ? { label: '%', f: 1 } : c === 'temp' ? unitOf('dtemp', DTEMP[units.temp]) : unitOf(c, units[c]); };

export interface HumidityRunInput {
  basic: boolean; /** pressure or elevation given */ pz: 'P' | 'z'; wet: WetMode; /** the humidity value given */ known: Known; gas?: GasModel;
  units: Record<HuCat, string>; values: Values;
}
/** filled: the calculated humidity values and P or z; NaN never, undefined = nothing to show */
export interface HumidityRun extends RunResult { P: number; T: number; r?: Result }

export function runHumidity({ basic, pz, wet, known, gas: g, units, values }: HumidityRunInput): HumidityRun {
  const s = sheet(HU_UNITS, units, HU_CAT, values), { read, show, warn, fill } = s;
  /** value in SI even when it is outside the limits */
  const si = (k: string) => { const v = values[k], c = HU_CAT[k]; return v === undefined ? NaN : c ? toSI(s.unit(c), v) : v; };
  const T = si('T'), uT = si('uT'), any0 = (x: number) => x >= 0;
  read('T', (x) => x > 173.15 - 1e-9); read('uT', any0);
  let P = 101325;
  if (!basic && pz === 'P') {
    P = si('P') > 0 ? si('P') : NaN; read('P', (x) => x > 0 && x <= 50e6);
    fill('z', P > 0 && P <= 101325 && P >= 22632 ? elevationFromP(P) : NaN);
  } else if (!basic) { const z = read('z', (x) => x >= -500 && x <= 11000); P = Number.isFinite(z) ? pFromElevation(z) : NaN; fill('P', P); }
  // humidity
  const kv = si(known), uV = si('uV'), c = g && T > 0 && P > 0 ? { g, T, P, wet } : undefined;
  read('uV', any0); read(known, () => true);
  let r: Result | undefined;
  if (c && Number.isFinite(kv)) {
    const Pw = PwFrom(c, known, kv);
    r = solve(c, known, kv);
    if (!r) s.wrong(known);
    for (const ch of checks(c, r, Pw)) warn('2', ch.msg);
    if (!r) warn('2', Pw >= P ? 'This value would need more water vapour than the total pressure allows.' : 'No solution for this value at these conditions.');
  }
  for (const k of KNOWNS) if (k !== known) fill(k, r ? (r[k] as number) : NaN);
  // ± in the unit of each value (temperatures: difference)
  const uVsi = uV > 0 ? uV * uvUnit(known, units).f : 0, pm: Record<string, string> = {};
  const spread = (r && c && (uT > 0 || uVsi > 0) ? uncertainty(c, known, kv, uT > 0 ? uT : 0, uVsi, r) : {}) as Record<string, number>;
  const noise = (k: string) => 1e-10 * Math.abs((r as unknown as Record<string, number>)[k] ?? 0);   // rounding residue, not an uncertainty
  for (const k of [...KNOWNS, 'es', 'Pws', 'f', 'Z', 'rho', 'vHumid', 'vDry']) {
    const cat = HU_CAT[k], d = spread[k], v = d === undefined || !cat ? d : d / (cat === 'temp' ? unitOf('dtemp', DTEMP[units.temp]).f : s.unit(cat).f);
    if (k !== known && v !== undefined && Number.isFinite(v) && d > noise(k)) pm[k] = `± ${+v.toPrecision(2)}`;
  }
  // saturation & gas
  for (const k of ['es', 'f', 'Pws', 'Z', 'rho', 'vHumid', 'vDry'] as const) show(k, r?.[k], HU_CAT[k]);
  // pressure dew point
  const P2 = read('P2', (x) => x > 0), d = r && g && P2 > 0 ? dewAtPressure(g, r.Pw, P, P2) : undefined;
  show('Pw2', d?.Pw2, 'pw'); show('Td2', d?.Td, 'temp'); show('Tdf2', d?.Tdf, 'temp');
  if (d && d.Pw2 >= P2) warn('4', 'At P₂ the water vapour pressure would exceed the total pressure.');
  if (wet === 'psy' && g && !g.air) warn('2', 'The psychrometer coefficient is for air; for this gas use the thermodynamic wet bulb.');
  return { ...s.result(), pm, P, T, r };
}

// ── inputs and results for links and the AI Connector: always the Advanced mode ──
/** gas by its preset (air, CH4 ...) or by the name of a compound */
export const gasOf = (value: string): GasModel | undefined => PRESETS.find((g) => g.id === value) ?? gasFromCompound(value);
const gas: Choice = { kind: 'choice', name: 'gas', key: 'gas', label: 'Gas', options: PRESETS.map((g) => ({ value: g.id, label: g.name })), default: PRESETS[0].id,
  open: { say: `${PRESETS.map((g) => g.id).join(', ')}, or the name of a compound of the properties tool`, find: (text) => {
    const p = PRESETS.find((g) => [g.id, g.name, g.name.replace(/ \(.*/, '')].some((x) => x.toLowerCase() === text.trim().toLowerCase()));
    if (p) return { value: p.id };
    const c = findCompound(text);
    return c.value && !usableCompounds().includes(c.value) ? { problem: `${c.value}: no critical constants or heat capacity for this tool` } : c;
  } } };
// the uncertainties have their own unit in a link; the page shows them in the unit of their value
const LISTS: Record<string, Unit[]> = { ...HU_UNITS, uT: HU_UNITS.dtemp, uV: [...HU_UNITS.dtemp, { label: '%', f: 1 }, ...[...HU_UNITS.A, ...HU_UNITS.x, ...HU_UNITS.h, ...HU_UNITS.pw, { label: 'ppm', f: 1 }]] };
const { num, pick, inferred, outUnit, outs } = builder(LISTS, HU_DEFAULT_UNITS);
/** ± values of a link in the units of the page */
export function pageValues(c: Choices, units: Record<string, string>, values: Values): Values {
  const u = { ...HU_DEFAULT_UNITS, ...units } as Record<HuCat, string>, cat = HU_CAT[c.known], v = { ...values };
  if (v.uT !== undefined) v.uT = Number((v.uT * unitOf('dtemp', units.uT).f / unitOf('dtemp', DTEMP[u.temp]).f).toPrecision(12));
  if (v.uV !== undefined && cat) v.uV = Number((v.uV * unitOf(cat === 'temp' ? 'dtemp' : cat, units.uV).f / uvUnit(c.known, u).f).toPrecision(12));
  return v;
}
export const pageUnits = (units: Record<string, string>) => { const u = { ...HU_DEFAULT_UNITS, ...units } as Record<HuCat, string>; return { ...Object.fromEntries(Object.keys(HU_UNITS).map((k) => [k, u[k as HuCat]])), dtemp: DTEMP[u.temp] } as Record<HuCat, string>; };
const known = (name: string, key: Known, label: string, unit: string) => num(name, key, label, unit, { when: is('known', key), unused: 'give one humidity value only' });
export const humiditySpec: ToolSpec = {
  slug: 'humidity', lists: LISTS, defaults: HU_DEFAULT_UNITS, fixedAtm: true, main: KNOWNS, none: 'No solution for these values',
  about: 'Humidity of air or another gas at a temperature and pressure: from any one humidity value all the others (relative humidity, dew and frost point, absolute humidity, mixing ratio, wet bulb, enthalpy, ppm, vapour pressure), saturation and gas properties, and the dew point at another pressure. One state of the gas; no process such as heating, mixing or drying.',
  words: 'relative humidity dew point frost wet bulb moist air psychrometric mixing ratio absolute humidity enthalpy water content ppm instrument air compressed air vapour pressure',
  hint: 'Give T and exactly one humidity value, and P or the elevation. P-other gives the dew point at another pressure, for example of compressed air. dT and d-value are optional uncertainties (±) of T and of the humidity value.',
  fields: [
    gas, inferred('known', (g) => KNOWNS.find((k) => g.has(k)) ?? 'RH'), inferred('pz', (g) => (g.has('z') && !g.has('P') ? 'z' : 'P')),
    num('T', 'T', 'Temperature (dry bulb)', 'temp', { required: always, limits: '-100 °C or more' }), num('P', 'P', 'Total pressure', 'p', { when: is('pz', 'P'), default: '1013.25 hPa (A)', limits: 'above 0 absolute, up to 50 MPa' }), num('elevation', 'z', 'Elevation, in place of the pressure (standard atmosphere)', 'elev', { when: is('pz', 'z'), unused: 'give either P or the elevation', limits: 'from -500 m to 11000 m' }),
    { ...known('RH', 'RH', 'Relative humidity over water (or one of the other humidity values)', '%'), required: always },
    known('dew-frost-point', 'Tdf', 'Dew point, below 0 °C frost point', 'temp'), known('absolute-humidity', 'A', 'Absolute humidity', 'A'), known('mixing-ratio', 'x', 'Mixing ratio, water per dry gas', 'x'), known('wet-bulb', 'Tw', 'Wet-bulb temperature', 'temp'), known('enthalpy', 'h', 'Enthalpy per kg dry gas', 'h'),
    known('RH-ice', 'RHi', 'Relative humidity over ice (below 0 °C)', '%'), known('dew-point', 'Td', 'Dew point over water, also below 0 °C', 'temp'), known('ppmv-dry', 'ppmv', 'Water content by volume, dry basis', 'ppm'), known('ppmv-wet', 'ppmvw', 'Water content by volume, wet basis', 'ppm'), known('ppm-mass', 'ppmw', 'Water content by mass, dry basis', 'ppm'), known('specific-humidity', 'q', 'Specific humidity, water per humid gas', 'x'), known('vapour-pressure', 'Pw', 'Water vapour partial pressure', 'pw'),
    pick('wet-bulb-type', 'wet', 'Wet bulb', [['thermo', 'Thermodynamic'], ['psy', 'Psychrometer (WMO)']], 'thermo'), num('P-other', 'P2', 'Other pressure, to get the dew point there', 'p', { limits: 'above 0 absolute' }),
    num('dT', 'uT', 'Uncertainty of T, ±', 'uT', { limits: '0 or more' }),
    { ...num('d-value', 'uV', 'Uncertainty of the humidity value, ±, in one of its units', 'uV', { limits: '0 or more' }), units: (c) => { const k = HU_CAT[c.known]; return !c.known ? labels(LISTS.uV) : !k ? ['%'] : labels(HU_UNITS[k === 'temp' ? 'dtemp' : k]); } },
  ],
  outUnits: [outUnit('unit-T', 'temp', 'Temperatures'), outUnit('unit-absolute', 'A', 'Absolute humidity'), outUnit('unit-mixing', 'x', 'Mixing ratio and specific humidity'), outUnit('unit-ppm', 'ppm', 'Water contents'), outUnit('unit-enthalpy', 'h', 'Enthalpy'), outUnit('unit-vapour', 'pw', 'Water vapour pressures'), outUnit('unit-density', 'rho', 'Density'), outUnit('unit-volume', 'v', 'Specific volumes'), outUnit('unit-p', 'p', 'Total pressure')],
  outputs: outs([
    ['RH', 'Relative humidity', '%'], ['Tdf', 'Dew/frost point', 'temp'], ['A', 'Absolute humidity', 'A'], ['x', 'Mixing ratio', 'x'], ['Tw', 'Wet-bulb temperature', 'temp'], ['h', 'Enthalpy per kg dry gas', 'h'], ['RHi', 'Relative humidity over ice', '%'], ['Td', 'Dew point over water', 'temp'], ['ppmv', 'Water content by volume, dry basis', 'ppm'], ['ppmvw', 'Water content by volume, wet basis', 'ppm'], ['ppmw', 'Water content by mass, dry basis', 'ppm'], ['q', 'Specific humidity', 'x'], ['Pw', 'Water vapour pressure', 'pw'],
    ['P', 'Total pressure at this elevation', 'p'], ['es', 'Saturation pressure of pure water', 'pw'], ['f', 'Enhancement factor'], ['Pws', 'Saturation vapour pressure in the gas', 'pw'], ['Z', 'Compressibility factor of the humid gas'], ['rho', 'Density of the humid gas', 'rho'], ['vHumid', 'Specific volume per kg humid gas', 'v'], ['vDry', 'Specific volume per kg dry gas', 'v'],
    ['Pw2', 'Water vapour pressure at P-other', 'pw'], ['Td2', 'Dew point at P-other', 'temp'], ['Tdf2', 'Dew/frost point at P-other', 'temp'],
  ]),
  hide: (k, c) => k === 'P' && c.pz === 'P',
  run: (c, units, values) => runHumidity({ basic: false, pz: c.pz as 'P', wet: c.wet as WetMode, known: c.known as Known, gas: gasOf(c.gas), units: pageUnits(units), values: pageValues(c, units, values) }),
};
