// Control valve: input checks, results and warnings, shared by the page (CVCalc.astro) and the AI Connector.
import { liquidCv, gasCv, liquidFlow, gasFlow, pickValve, STYLES, kvFromCv, gasVolume, gasVolumeStd, type LiqResult, type GasResult, type Size } from '../calc/cv.ts';
import { quantity, DEFAULT_SETTINGS, findUnit, toSI, fromSI, type Unit } from '../calc/units.ts';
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
