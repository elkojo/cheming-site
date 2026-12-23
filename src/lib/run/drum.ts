// Drum: input checks, results and warnings, shared by the page (DrumCalc.astro) and the AI Connector.
import { geometry, level, type Datum, type Drum, type Geometry, type HeadId, type Orientation } from '../calc/drum.ts';
import { DRUM_UNITS, type DrumCat } from '../calc/drum-units.ts';
import { findUnit, fromSI, toSI } from '../calc/units.ts';
import { fmt, type RunResult, type Typed } from './types.ts';

export type DrumKey = 'D' | 'L' | 'hh' | 'h' | 'n' | 'l' | 'll' | 'q' | 'qin' | 'qout';
/** Unit category of each input. */
export const DRUM_CAT: Record<DrumKey, DrumCat> = { D: 'len', L: 'len', hh: 'len', h: 'len', n: 'len', l: 'len', ll: 'len', q: 'flow', qin: 'flow', qout: 'flow' };
export const DRUM_LEVELS = [['hh', 'HHLL'], ['h', 'HLL'], ['n', 'NLL'], ['l', 'LLL'], ['ll', 'LLLL']] as const;
/** Level pairs: upper level, lower level, and the flow that moves the level between them. */
export const DRUM_PAIRS = [['hh', 'h', 'in'], ['h', 'n', 'in'], ['n', 'l', 'out'], ['h', 'l', 'out'], ['l', 'll', 'out']] as const;

export interface DrumInput {
  orient: Orientation;
  datum: Datum;
  head: HeadId;
  /** one rate for inflow and outflow, or two */
  flow: 'one' | 'two';
  units: Record<DrumCat, string>;
  values: Partial<Record<DrumKey, Typed>>;
}
export interface DrumRun extends RunResult {
  /** for the sketch, SI; undefined while the drum itself is incomplete */
  view?: { d: Drum; g: Geometry; marks: { ab: string; h: number }[]; nll?: number };
}

export function runDrum(input: DrumInput): DrumRun {
  const { orient, datum, head } = input;
  const vert = orient === 'vertical';
  const unit = (c: DrumCat) => findUnit(DRUM_UNITS[c], input.units[c]);
  const outputs: DrumRun['outputs'] = {}, invalid: DrumRun['invalid'] = {}, warnings: string[] = [];
  const read = (k: DrumKey, ok: (x: number) => boolean): number => {
    const v = input.values[k];
    const x = v === undefined ? NaN : toSI(unit(DRUM_CAT[k]), v);
    invalid[k] = v !== undefined && !(Number.isFinite(x) && ok(x));
    return invalid[k] ? NaN : x;
  };
  const put = (k: string, v: number | undefined, c?: DrumCat) => {
    outputs[k] = v === undefined || !Number.isFinite(v) ? undefined : c ? fromSI(unit(c), v) : v;
  };

  const D = read('D', (x) => x > 0), L = read('L', (x) => x >= 0);
  const ok = Number.isFinite(D) && Number.isFinite(L);
  const d: Drum = { orient, head, D, L, datum };
  const g = ok ? geometry(d) : undefined;
  put('ld', ok ? L / D : undefined); put('hd', g?.head.depth, 'len'); put('ov', g?.overall, 'len');
  put('vh', g?.head.volume, 'vol'); put('vs', g?.shell, 'vol'); put('vt', g?.total, 'vol');

  // levels
  const hv: Partial<Record<DrumKey, number>> = {}, vv: Partial<Record<DrumKey, number>> = {};
  const marks: { ab: string; h: number }[] = [];
  for (const [k, ab] of DRUM_LEVELS) {
    const h = read(k, (x) => (vert && datum === 'tangent') || x >= 0);
    if (!g || !Number.isFinite(h)) { for (const s of ['v', 'a', 's']) put(`${k}-${s}`, undefined); continue; }
    const r = level(d, g, h);
    if (r.outside) {
      invalid[k] = true;
      warnings.push(`${ab} is outside the drum (${fmt(fromSI(unit('len'), g.hMin))} to ${fmt(fromSI(unit('len'), g.hMax))} ${input.units.len}${vert && datum === 'tangent' ? ' from the bottom tangent line' : ''}); results shown for the nearest end.`);
    }
    hv[k] = h; vv[k] = r.volume; marks.push({ ab, h });
    put(`${k}-v`, r.volume, 'vol'); put(`${k}-a`, r.section, 'area'); put(`${k}-s`, r.surface, 'area');
  }
  // level order
  const given = DRUM_LEVELS.filter(([k]) => hv[k] !== undefined);
  for (let i = 0; i + 1 < given.length; i++) {
    const [a, an] = given[i], [b, bn] = given[i + 1];
    if (!(hv[a]! > hv[b]!)) warnings.push(`${an} should be above ${bn}.`);
  }
  // vapour space above HLL
  if (g && hv.h !== undefined) {
    const R = D / 2, ht = vert && datum === 'bottom' ? hv.h - g.head.depth : hv.h;
    const r = level(d, g, hv.h);
    put('vap-h', vert ? L - ht : D - hv.h, 'len'); put('vap-v', g.total - r.volume, 'vol');
    put('vap-a', vert ? undefined : Math.PI * R * R - r.section, 'area'); put('vap-s', vert ? Math.PI * R * R : undefined, 'area');
  } else for (const s of ['h', 'v', 'a', 's']) put(`vap-${s}`, undefined);

  // flows and times
  let qin: number, qout: number;
  if (input.flow === 'one') qin = qout = read('q', (x) => x > 0);
  else { qin = read('qin', (x) => x > 0); qout = read('qout', (x) => x > 0); }
  for (const [a, b, basis] of DRUM_PAIRS) {
    const va = vv[a], vb = vv[b], dv = va !== undefined && vb !== undefined ? va - vb : undefined;
    put(`${a}-${b}-v`, dv, 'vol');
    put(`${a}-${b}-t`, dv === undefined ? undefined : dv / (basis === 'in' ? qin : qout), 'time');
  }
  const view = g ? { d, g, marks, nll: hv.n !== undefined ? Math.min(g.hMax, Math.max(g.hMin, hv.n)) : undefined } : undefined;
  return { outputs, invalid, warnings, view };
}
