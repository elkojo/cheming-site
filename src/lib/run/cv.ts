// Control valve: input checks, results and warnings, shared by the page (CVCalc.astro) and the AI Connector.
import { liquidCv, gasCv, liquidFlow, gasFlow, pickValve, STYLES, kvFromCv, gasVolume, gasVolumeStd, type LiqResult, type GasResult, type Size } from '../calc/cv.ts';
import { quantity, DEFAULT_SETTINGS, findUnit, toSI, fromSI, type Unit } from '../calc/units.ts';
import { always, labels, opt, type Choices, type Num, type OutUnit, type ToolSpec } from './spec.ts';
import { fmt, type Out, type RunResult, type Typed } from './types.ts';

const Q = (q: string) => quantity(q).units(DEFAULT_SETTINGS);
const P = Q('pressure').filter((u) => !/column/.test(u.label));
const DP: Unit[] = [['bar', 1e5], ['kPa', 1e3], ['psi', 6894.757293168], ['kg/cm²', 98066.5]].map(([label, f]) => ({ label: label as string, f: f as number }));
const VF = Q('vflow');
/** Units of the inputs and results that have a choice; the others are fixed (Z, k, FL, xT, Cv: none; M: kg/kmol; mf: %). */
export const CV_UNITS = {
  w: Q('mflow'), p1: P, p2: P, dp: DP, rho: Q('density'), pv: P, pc: P, q: VF, t: Q('temp'), v1: VF, v2: VF,
  vs: VF.map((u) => ({ label: `Std ${u.label}`, f: u.f })), dpc: DP, wmax: Q('mflow'),
} satisfies Record<string, Unit[]>;
export type CvUnitKey = keyof typeof CV_UNITS;
export const CV_DEFAULT_UNITS: Record<CvUnitKey, string> = {
  w: 'kg/h', p1: 'bar (A)', p2: 'bar (A)', dp: 'bar', rho: 'kg/m³', pv: 'bar (A)', pc: 'bar (A)', q: 'm³/h', t: 'K (Kelvin)',
  v1: 'm³/h', v2: 'm³/h', vs: 'Std m³/h', dpc: 'bar', wmax: 'kg/h',
};

export type CvKey = 'w' | 'p1' | 'p2' | 'rho' | 'pv' | 'pc' | 'mw' | 't' | 'z' | 'k' | 'cfl' | 'cxt' | 'mf' | 'icv';
export interface CvInput {
  phase: 'liquid' | 'gas';
  /** id of a style in STYLES, or 'custom' = own FL and xT (cfl, cxt) */
  style: string;
  units: Record<CvUnitKey, string>;
  values: Partial<Record<CvKey, Typed>>;
}
export interface CvRun extends RunResult {
  /** rated Cv of the suggested valve, used for the fully open case when no installed Cv is given */
  suggestedCv?: number;
}

export function runCv(input: CvInput): CvRun {
  const gas = input.phase === 'gas', custom = input.style === 'custom';
  const unit = (k: CvUnitKey) => findUnit(CV_UNITS[k], input.units[k]);
  const outputs: Record<string, Out> = {}, invalid: Record<string, boolean> = {}, warnings: string[] = [];
  let bad = false;
  const read = (k: CvKey, ok: (x: number) => boolean): number => {
    const v = input.values[k];
    const x = v === undefined ? NaN : k in CV_UNITS ? toSI(unit(k as CvUnitKey), v) : v;
    invalid[k] = v !== undefined && !(Number.isFinite(x) && ok(x));
    if (invalid[k]) bad = true;
    return invalid[k] ? NaN : x;
  };
  const put = (k: string, v: Out, u?: CvUnitKey) => {
    outputs[k] = typeof v === 'string' ? v : v === undefined || !Number.isFinite(v) ? (bad ? NaN : undefined) : u ? fromSI(unit(u), v) : v;
  };
  const pos = (x: number) => x > 0;

  const w = read('w', pos) * 3600;                                // kg/h
  const p1 = read('p1', pos) / 1e5, p2 = read('p2', pos) / 1e5;   // bar a
  const pOk = Number.isFinite(p1) && Number.isFinite(p2), dpOk = pOk && p2 < p1;
  if (pOk && !dpOk) { invalid.p2 = true; bad = true; }
  put('dp', dpOk ? (p1 - p2) * 1e5 : undefined, 'dp');
  const cfl = read('cfl', (x) => x > 0 && x <= 1), cxt = read('cxt', (x) => x > 0 && x <= 1);
  const mf = read('mf', (x) => x > 0 && x <= 100) / 100;

  // the service: Cv for a valve's FL / xT, and the flow through a valve of a given Cv
  type Service = { calc: (s: Size) => LiqResult | GasResult; flowAt: (s: Size, cv: number) => number };
  let service: Service | undefined;
  if (!gas) {
    const rho = read('rho', pos), pv = read('pv', (x) => x >= 0) / 1e5, pc = read('pc', pos) / 1e5;
    put('q', Number.isFinite(w / rho) ? w / 3600 / rho : undefined, 'q');
    if ([w, rho, pv, pc].every(Number.isFinite) && dpOk && pv < pc) {
      const l = { w, p1, p2, rho, pv, pc };
      service = { calc: (s) => liquidCv(l, s.fl), flowAt: (s, cv) => liquidFlow(l, s.fl, cv) };
    }
  } else {
    const mw = read('mw', pos), t = read('t', pos), z = read('z', pos), k = read('k', (x) => x > 1 && x < 2);
    const vOk = [w, mw, t, z].every(Number.isFinite);
    put('v1', vOk && Number.isFinite(p1) ? gasVolume(w, mw, t, z, p1) : undefined, 'v1');
    put('v2', vOk && Number.isFinite(p2) ? gasVolume(w, mw, t, z, p2) : undefined, 'v2');
    put('vs', Number.isFinite(w) && Number.isFinite(mw) ? gasVolumeStd(w, mw) : undefined, 'vs');
    if (vOk && Number.isFinite(k) && dpOk) {
      const g = { w, p1, p2, mw, t, z, k };
      service = { calc: (s) => gasCv(g, s.xt), flowAt: (s, cv) => gasFlow(g, s.xt, cv) };
    }
  }

  // required Cv and valve size
  const st = STYLES.find((s) => s.id === input.style);
  if (!custom && !st) throw new Error(`unknown valve style ${input.style}`);
  let size: Size | undefined, result: LiqResult | GasResult | undefined;
  if (service && custom && Number.isFinite(cfl) && Number.isFinite(cxt)) {
    size = { size: '', cv: NaN, fl: cfl, xt: cxt }; result = service.calc(size);
  } else if (service && st && Number.isFinite(mf)) {
    const pick = pickValve(st, service.calc, mf);
    if (pick) { size = pick.size; result = pick.result; }
    else {
      size = st.sizes[st.sizes.length - 1]; result = service.calc(size);
      warnings.push(`Required Cv exceeds ${fmt(mf * 100)} % of the largest ${st.name.toLowerCase()} in the table (${size.size}″, Cv ${size.cv}): use a larger valve, another style or parallel valves.`);
    }
  }
  const flashing = !!result && 'flashing' in result && result.flashing;
  put('cv', result?.cv); put('kv', result ? kvFromCv(result.cv) : undefined);
  for (const k of ['ff', 'dpc', 'x', 'xc', 'y', 'reg']) if (!result) put(k, undefined);
  if (result && 'ff' in result) {
    put('ff', result.ff); put('dpc', result.dpChoked * 1e5, 'dpc');
    put('reg', result.choked ? (flashing ? 'Choked: flashing (p₂ below vapour pressure)' : 'Choked: cavitating') : 'Subcritical (not choked)');
  } else if (result && 'x' in result) {
    put('x', result.x); put('xc', result.xChoked); put('y', result.y);
    put('reg', result.choked ? 'Choked (sonic at the vena contracta)' : 'Subcritical (not choked)');
  }
  const fit = result && size && !custom && result.cv <= mf * size.cv ? { size, frac: result.cv / size.cv } : undefined;
  put('size', size && !custom ? (fit ? `${size.size}″ ${st!.name.toLowerCase()}` : 'none in the table') : undefined);
  put('rcv', fit?.size.cv); put('frac', fit && fit.frac * 100);
  put('fl', size?.fl); put('xt', size?.xt);

  // valve fully open
  const icv = read('icv', pos);
  const cvOpen = Number.isFinite(icv) ? icv : fit?.size.cv;
  const wmax = service && size && cvOpen !== undefined ? service.flowAt(size, cvOpen) : undefined;
  put('wmax', wmax === undefined ? undefined : wmax / 3600, 'wmax'); put('wr', wmax === undefined ? undefined : wmax / w);

  if (flashing) warnings.push('Flashing: the outlet is two-phase; check outlet velocity and erosion, and the downstream line as two-phase.');
  else if (result?.choked && !gas) warnings.push('Cavitation: consider a valve with a higher FL, anti-cavitation trim, or a smaller pressure drop.');
  if (fit && fit.frac < 0.1) warnings.push('Under 10 % of rated Cv: the valve may be too large for good control at this flow.');
  return { outputs, invalid, warnings, suggestedCv: fit?.size.cv };
}

// ── inputs and results for links and the AI Connector ──
const liquid = (c: Choices) => c.phase === 'liquid', gas = (c: Choices) => c.phase === 'gas';
const custom = (c: Choices) => c.style === 'custom';
const must = (f: Num, limits: string): Num => ({ ...f, required: always, limits });
const cvNum = (name: string, key: string, label: string, when?: Num['when']): Num =>
  ({ kind: 'number', name, key, label, when, ...(key in CV_UNITS ? { units: () => labels(CV_UNITS[key as CvUnitKey]), unitGroup: key } : {}) });
const cvOut = (name: string, group: CvUnitKey, label: string): OutUnit => ({ name, group, label, units: labels(CV_UNITS[group]), default: CV_DEFAULT_UNITS[group] });
/** Size of an existing valve, only from the tool's own numbers (limits approved by the owner 2026-12-23). */
export function valveVerdict(needed: number, rated: number, flowRatio: number, limit: number): string {
  if (flowRatio < 1) return 'Undersized: the fully open valve passes less than the required flow.';
  if (needed > limit / 100 * rated) return `Little margin: the required Cv is above ${fmt(limit)} % of the rated Cv.`;
  if (needed < 0.1 * rated) return 'Possibly oversized: the required Cv is below 10 % of the rated Cv.';
  return `Adequate: the required Cv is between 10 % and ${fmt(limit)} % of the rated Cv.`;
}
export const cvSpec: ToolSpec = {
  slug: 'cv', lists: CV_UNITS, defaults: CV_DEFAULT_UNITS, fixedAtm: true, main: ['cv'], none: 'pv: the vapour pressure must be below the critical pressure',
  hint: 'Used for liquid: rho, pv, pc. Used for gas: M, T1, Z, k. With valve = custom: FL for liquid, xT for gas.',
  run: (c, units, values) => runCv({ phase: c.phase as 'liquid', style: c.style, units: units as Record<CvUnitKey, string>, values }),
  hide: (key, c) => c.style === 'custom' && ['fl', 'xt'].includes(key),
  verdict: (r, v) => (v.icv === undefined ? 'No verdict on an existing valve: its rated Cv was not given.' : `Verdict on the given valve: ${valveVerdict(r.outputs.cv as number, v.icv, r.outputs.wr as number, v.mf!)}`),
  about: 'Calculates the required Cv / Kv of a control valve for liquid or gas, suggests a size from representative coefficients, and the flow through the fully open valve. With the rated Cv of an existing valve (input Cv) it also gives a verdict on its size. No correction for viscosity or for fittings (valve size = line size); no two-phase inlet, noise, actuator or material checks.',
  words: 'valve kv fcv lcv pcv tcv data sheet datasheet sizing size check choked cavitation flashing globe butterfly ball',
  fields: [
    { kind: 'choice', name: 'fluid', key: 'phase', label: 'Fluid', required: always, default: 'liquid', options: [opt('liquid', 'Liquid'), opt('gas', 'Gas or vapour')] },
    { kind: 'choice', name: 'valve', key: 'style', label: 'Valve style (custom = own FL and xT from the data sheet)', required: always, default: STYLES[0].id, options: [...STYLES.map((s) => opt(s.id, s.name)), opt('custom', 'Own FL and xT')] },
    must(cvNum('W', 'w', 'Mass flow'), 'above 0'), must(cvNum('p1', 'p1', 'Upstream pressure'), 'above 0 absolute'), must(cvNum('p2', 'p2', 'Downstream pressure'), 'below the upstream pressure'),
    must(cvNum('rho', 'rho', 'Liquid density', liquid), 'above 0'), must(cvNum('pv', 'pv', 'Vapour pressure', liquid), 'below the critical pressure'), must(cvNum('pc', 'pc', 'Critical pressure', liquid), 'above 0 absolute'),
    { ...must(cvNum('M', 'mw', 'Molar mass', gas), 'above 0'), units: () => ['kg/kmol', 'g/mol'], unitOptional: true },
    must(cvNum('T1', 't', 'Inlet temperature', gas), 'above absolute zero'), must(cvNum('Z', 'z', 'Compressibility factor', gas), 'above 0'), must(cvNum('k', 'k', 'Heat capacity ratio cp/cv', gas), 'between 1 and 2'),
    // the page wants both; the one that has no part in the result (xT for a liquid, FL for a gas) takes the page's example value
    { ...cvNum('FL', 'cfl', 'Liquid pressure recovery factor', custom), limits: 'above 0, up to 1', required: liquid, default: '0.9', defaultWhen: gas, defaultMatters: () => false },
    { ...cvNum('xT', 'cxt', 'Pressure drop ratio factor', custom), limits: 'above 0, up to 1', required: gas, default: '0.7', defaultWhen: liquid, defaultMatters: () => false },
    { ...cvNum('limit', 'mf', 'Design limit, share of rated Cv'), limits: 'above 0, up to 100 %', defaultMatters: (c) => !custom(c), units: () => ['%'], unitOptional: true, default: '80' },
    { ...cvNum('Cv', 'icv', 'Rated Cv of the installed valve'), limits: 'above 0' },
  ],
  outUnits: [cvOut('unit-Q', 'q', 'Volume flow'), cvOut('unit-V1', 'v1', 'Volume flow, upstream'), cvOut('unit-V2', 'v2', 'Volume flow, downstream'),
    cvOut('unit-Vstd', 'vs', 'Standard volume flow'), cvOut('unit-Wmax', 'wmax', 'Maximum flow, valve fully open')],
  outputs: [
    { key: 'cv', label: 'Required Cv' }, { key: 'kv', label: 'Required Kv', unit: 'm³/h' }, { key: 'reg', label: 'Flow regime' },
    { key: 'dp', label: 'Pressure drop', group: 'dp' }, { key: 'q', label: 'Volume flow', group: 'q' }, { key: 'v1', label: 'Volume flow, upstream', group: 'v1' },
    { key: 'v2', label: 'Volume flow, downstream', group: 'v2' }, { key: 'vs', label: 'Standard volume flow (101.325 kPa, 20 °C)', group: 'vs' },
    { key: 'ff', label: 'Liquid critical pressure ratio factor FF' }, { key: 'dpc', label: 'Choked pressure drop', group: 'dpc' },
    { key: 'x', label: 'Pressure drop ratio x' }, { key: 'xc', label: 'Choked pressure drop ratio Fk·xT' }, { key: 'y', label: 'Expansion factor Y' },
    { key: 'size', label: 'Suggested valve (representative coefficients)' }, { key: 'rcv', label: 'Rated Cv of the suggested valve' }, { key: 'frac', label: 'Share of its rated Cv used', unit: '%' },
    { key: 'fl', label: 'FL used' }, { key: 'xt', label: 'xT used' },
    { key: 'wmax', label: 'Maximum flow, valve fully open', group: 'wmax' }, { key: 'wr', label: 'Maximum flow / design flow' },
  ],
};
