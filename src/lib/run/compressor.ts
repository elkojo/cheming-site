// Compressor: input checks, results and warnings, shared by the page (CompressorCalc.astro) and the AI Connector.
import { compressor, massFromVol, volFromMass, stdFromMass, massFromStd, hMaxImpeller, type CompInput, type CompResult } from '../calc/compressor.ts';
import { COMP_DEFAULT_UNITS, COMP_UNITS, STD_TEMPS, type CompCat } from '../calc/compressor-units.ts';
import { always, builder, type Given, type ToolSpec } from './spec.ts';
import { asShown, fmt, sheet, type RunResult, type Values } from './types.ts';

export const COMP_CAT: Record<string, CompCat> = { ps: 'p', pd: 'p', v: 'vflow', m: 'mflow', vstd: 'vstd', ts: 'temp', tdLim: 'temp', tdLimC: 'temp', hMax: 'head' };
export const STD_LABEL: Record<string, string> = { '0': '0 °C', '15': '15 °C', '20': '20 °C', '60F': '60 °F' };

export interface CompRunInput {
  given: 'vol' | 'mass' | 'std';
  /** key of STD_TEMPS */
  std: string;
  /** maximum head per impeller: estimated from the molar mass, or typed */
  hmode: 'est' | 'typed';
  units: Record<CompCat, string>;
  values: Values;
}
export interface CompRun extends RunResult { view?: CompResult; warnR: string[]; warnC: string[] }

export function runCompressor({ given, std, hmode, units, values }: CompRunInput): CompRun {
  const v = { ...values }, s = sheet(COMP_UNITS, units, COMP_CAT, v), { read, show, fill } = s;
  const pos = (x: number) => x > 0, pct = (x: number) => x > 0 && x <= 100;
  const tStd = STD_TEMPS[std];
  const ps = read('ps', pos), pd = read('pd', pos);
  const mw = read('mw', pos), k = read('k', (x) => x > 1 && x < 2), ts = read('ts', pos);
  const zs = read('zs', (x) => x > 0 && x < 3), zd = read('zd', (x) => x > 0 && x < 3);

  // linked flows: one is given, the other two follow
  const m = given === 'vol' ? massFromVol(read('v', pos), ps, mw, zs, ts) : given === 'mass' ? read('m', pos) : massFromStd(read('vstd', pos), mw, tStd);
  if (given !== 'vol') fill('v', volFromMass(m, ps, mw, zs, ts));
  if (given !== 'mass') fill('m', m);
  if (given !== 'std') fill('vstd', stdFromMass(m, mw, tStd));

  // maximum head per impeller: estimate from Mw until typed
  if (hmode === 'est') { fill('hMax', Number.isFinite(mw) ? hMaxImpeller(mw) * 9.80665 : NaN); v.hMax = s.filled.hMax === undefined ? undefined : asShown(s.filled.hMax); }
  const hMaxJ = read('hMax', pos);

  const x: CompInput = {
    ps, pd, m, mw, k, ts, zs, zd,
    tdLim: read('tdLim', pos), rcLim: read('rcLim', (n) => n > 1), etaIs: read('etaIs', pct) / 100, etaMechR: read('etaMechR', pct) / 100,
    etaP: read('etaP', pct) / 100, hMax: hMaxJ / 9.80665, tdLimC: read('tdLimC', pos),
    etaDrv: read('etaDrv', pct) / 100, margin: read('margin', (n) => n >= 100 && n < 300) / 100,
  };
  const core = [ps, pd, m, mw, k, ts, zs, zd];
  const r = core.every(Number.isFinite) && pd > ps ? compressor(x) : undefined;

  show('r', r?.r); show('z', r?.z);
  const R = r?.recip, C = r?.cent;
  show('nt', R?.nt); show('nr', R?.nr); show('n', R?.n); show('rc', R?.rc);
  show('tdIs', R?.tdIs, 'temp'); show('td', R?.td, 'temp'); show('hIs', R?.hIsStage, 'head'); show('gasR', R?.gas, 'power');
  show('had', C?.had, 'head'); show('nexp', C?.nExp); show('hp', C?.hp, 'head'); show('etaIsC', C?.etaIs, undefined, 100); show('tdC', C?.td, 'temp');
  show('nImpX', C?.nImpExact); show('nImp', C && Number.isFinite(C.nImpExact) ? C.nImp : undefined); show('hImp', C && Number.isFinite(C.nImpExact) ? C.hImp * 9.80665 : undefined, 'head');
  show('gasC', C?.gas, 'power');
  for (const [kk, vr, vc] of [['gas', R?.gas, C?.gas], ['mech', R ? R.shaft - R.gas : undefined, C?.mech], ['shaft', R?.shaft, C?.shaft], ['drv', R?.drv, C?.drv], ['rating', R?.rating, C?.rating]] as const) {
    show(`${kk}-r`, vr, 'power'); show(`${kk}-c`, vc, 'power');
  }

  const T = (t: number) => s.text(t, 'temp');
  const wr: string[] = [], wc: string[] = [];
  if (core.every(Number.isFinite) && !(pd > ps)) wr.push('Discharge pressure must be above the suction pressure.');
  if (R) {
    if (R.tdImpossible) wr.push(`The temperature limit ${T(x.tdLim)} is not above the suction temperature: no number of stages can meet it.`);
    if (Number.isFinite(mw) && mw <= 12 && x.tdLim > 135 + 273.15) wr.push(`Hydrogen-rich gas (<i>M</i><sub>w</sub> ≤ 12): API 618 limits the predicted discharge temperature to 135 °C.`);
    if (R.n > 6) wr.push(`${R.n} stages: the sketch shows the first two and the last.`);
    if (R.rc < 1.5 && R.n === 1) wr.push('Ratio below 1.5: a blower or fan may suit better than a reciprocating compressor.');
  }
  if (C) {
    if (C.td > x.tdLimC) wc.push(`Discharge temperature ${T(C.td)} exceeds the limit ${T(x.tdLimC)}: split the compression into sections with intercooling (Branan: most multistage machines stay below 120–150 °C; 230–260 °C is the mechanical limit).`);
    if (C.nImp > 8) wc.push(`${C.nImp} impellers: more than about eight per casing, so more than one casing (or a higher head per impeller) is needed.`);
    if (C.etaIs > 0 && x.etaP < 0.6) wc.push('Polytropic efficiency below 60 % is unusual for centrifugal compressors (typically 70–80 %).');
  }
  if (s.bad) wr.push('Some inputs are invalid (red border).');
  return {
    outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnR: wr, warnC: wc, warnings: [...wr, ...wc], view: R?.stages.length ? r : undefined,
    notes: hmode === 'est' && s.filled.hMax !== undefined ? [`Maximum head per impeller, estimated from the molar mass: ${fmt(s.filled.hMax)} ${units.head}`] : [],
  };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(COMP_UNITS, COMP_DEFAULT_UNITS);
const oneFlow = (_: unknown, g: Given) => !['v', 'm', 'vstd'].some((k) => g.has(k));
const flow = { limits: 'above 0; give exactly one of Vs, M, Vstd', unused: 'give only one of Vs, M and Vstd', required: oneFlow };
export const compressorSpec: ToolSpec = {
  slug: 'compressor', lists: COMP_UNITS, defaults: COMP_DEFAULT_UNITS, fixedAtm: true, main: ['r'],
  about: 'Ideal-gas compression with an average Z for one duty, as a reciprocating machine (stages, discharge temperature, power) and as a centrifugal machine (polytropic head, impellers, discharge temperature, power), with driver input and motor rating. Study estimate: no surge, no interstage pressure drops, no real-gas equation of state.',
  words: 'compression reciprocating centrifugal stages intercooling polytropic isentropic adiabatic head impeller blower motor power',
  hint: 'Give exactly one of Vs, M, Vstd. std-at is the reference temperature of the standard volume (1 atm).',
  fields: [
    inferred('given', (g) => (g.has('v') ? 'vol' : g.has('m') ? 'mass' : g.has('vstd') ? 'std' : 'vol')),
    inferred('hmode', (g) => (g.has('hMax') ? 'typed' : 'est')),
    pick('std-at', 'std', 'Standard conditions at 1 atm', Object.entries(STD_LABEL), '20', { required: (_, g) => g.has('vstd') }),
    num('Ps', 'ps', 'Suction pressure', 'p', { required: always, limits: 'above 0 absolute' }), num('Pd', 'pd', 'Discharge pressure', 'p', { required: always, limits: 'above the suction pressure' }),
    num('Vs', 'v', 'Volume flow at suction conditions', 'vflow', { ...flow, when: (c) => c.given === 'vol' }), num('M', 'm', 'Mass flow', 'mflow', { ...flow, when: (c) => c.given === 'mass' }),
    num('Vstd', 'vstd', 'Standard volume flow', 'vstd', { ...flow, when: (c) => c.given === 'std' }),
    num('Mw', 'mw', 'Molar mass', 'kg/kmol|g/mol', { required: always, limits: 'above 0' }), num('k', 'k', 'Ratio of specific heats cp/cv', '', { required: always, limits: 'between 1 and 2' }),
    num('Ts', 'ts', 'Suction temperature', 'temp', { required: always, limits: 'above absolute zero' }),
    num('Zs', 'zs', 'Compressibility at suction', '', { default: '1', limits: 'above 0, below 3' }), num('Zd', 'zd', 'Compressibility at discharge', '', { default: '1', limits: 'above 0, below 3' }),
    num('Tlim', 'tdLim', 'Discharge-temperature limit, reciprocating', 'temp', { default: '150 °C' }), num('rlim', 'rcLim', 'Maximum compression ratio per stage, reciprocating', '', { default: '5', limits: 'above 1' }),
    num('eta-is', 'etaIs', 'Isentropic efficiency, reciprocating', '%', { default: '80', limits: 'above 0, up to 100 %' }), num('eta-p', 'etaP', 'Polytropic efficiency, centrifugal', '%', { default: '75', limits: 'above 0, up to 100 %' }),
    num('Tlim-c', 'tdLimC', 'Discharge-temperature limit, centrifugal', 'temp', { default: '190 °C' }), num('Hmax', 'hMax', 'Maximum polytropic head per impeller; left out = GPSA estimate from Mw', 'head', { limits: 'above 0' }),
    num('eta-mech', 'etaMechR', 'Mechanical efficiency, reciprocating', '%', { default: '95', limits: 'above 0, up to 100 %' }), num('eta-drv', 'etaDrv', 'Driver efficiency', '%', { default: '95', limits: 'above 0, up to 100 %' }),
    num('margin', 'margin', 'Motor rating, share of the shaft power', '%', { default: '110', limits: '100 % or more, below 300 %' }),
  ],
  outUnits: [outUnit('unit-power', 'power', 'Powers'), outUnit('unit-head', 'head', 'Heads'), outUnit('unit-Vs', 'vflow', 'Suction volume flow'), outUnit('unit-M', 'mflow', 'Mass flow'), outUnit('unit-Vstd', 'vstd', 'Standard volume flow')],
  outputs: outs([
    ['r', 'Overall compression ratio'], ['v', 'Volume flow at suction conditions', 'vflow'], ['m', 'Mass flow', 'mflow'], ['vstd', 'Standard volume flow', 'vstd'], ['z', 'Average compressibility'],
    ['nt', 'Reciprocating: stages for the temperature limit'], ['nr', 'Reciprocating: stages for the ratio limit'], ['n', 'Reciprocating: number of stages'], ['rc', 'Reciprocating: compression ratio per stage'],
    ['tdIs', 'Reciprocating: discharge temperature, isentropic', 'temp'], ['td', 'Reciprocating: discharge temperature, actual', 'temp'], ['hIs', 'Reciprocating: isentropic head per stage', 'head'],
    ['gas-r', 'Reciprocating: gas power', 'power'], ['mech-r', 'Reciprocating: mechanical losses', 'power'], ['shaft-r', 'Reciprocating: shaft power', 'power'], ['drv-r', 'Reciprocating: driver input power', 'power'], ['rating-r', 'Reciprocating: minimum motor rating', 'power'],
    ['had', 'Centrifugal: adiabatic head', 'head'], ['nexp', 'Centrifugal: polytropic exponent (n - 1)/n'], ['hp', 'Centrifugal: polytropic head', 'head'], ['etaIsC', 'Centrifugal: equivalent isentropic efficiency', '%'], ['tdC', 'Centrifugal: discharge temperature', 'temp'],
    ['nImpX', 'Centrifugal: impellers needed, exact'], ['nImp', 'Centrifugal: number of impellers'], ['hImp', 'Centrifugal: polytropic head per impeller', 'head'],
    ['gas-c', 'Centrifugal: gas power', 'power'], ['mech-c', 'Centrifugal: mechanical losses', 'power'], ['shaft-c', 'Centrifugal: shaft power', 'power'], ['drv-c', 'Centrifugal: driver input power', 'power'], ['rating-c', 'Centrifugal: minimum motor rating', 'power'],
  ]),
  run: (c, units, values) => runCompressor({ given: c.given as 'vol', std: c.std, hmode: c.hmode as 'est', units: units as Record<CompCat, string>, values }),
};
