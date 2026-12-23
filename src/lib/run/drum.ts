// Drum: input checks, results and warnings, shared by the page (DrumCalc.astro) and the AI Connector.
import { geometry, HEADS, level, type Datum, type Drum, type Geometry, type HeadId, type Orientation } from '../calc/drum.ts';
import { DRUM_DEFAULT_UNITS, DRUM_UNITS, type DrumCat } from '../calc/drum-units.ts';
import { findUnit, fromSI, toSI } from '../calc/units.ts';
import { always, labels, opt, type Num, type OutSpec, type OutUnit, type ToolSpec } from './spec.ts';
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

// ── inputs and results for links and the AI Connector ──
const len = (name: string, key: string, label: string): Num => ({ kind: 'number', name, key, label, units: () => labels(DRUM_UNITS.len), unitGroup: 'len' });
const flow = (name: string, key: string, label: string, mode: string): Num => ({ kind: 'number', name, key, label, units: () => labels(DRUM_UNITS.flow), unitGroup: 'flow', limits: 'above 0', when: (c) => c.flow === mode });
const drumOut = (name: string, group: DrumCat, label: string): OutUnit => ({ name, group, label, units: labels(DRUM_UNITS[group]), default: DRUM_DEFAULT_UNITS[group] });
const PAIR_NAMES: Record<string, string> = { 'hh-h': 'Alarm to trip, rising', 'h-n': 'Surge', 'n-l': 'Hold-up', 'h-l': 'Working volume (hold-up + surge)', 'l-ll': 'Alarm to trip, falling' };
const LEVEL_KEYS = ['hh', 'h', 'n', 'l', 'll'];
export const drumSpec: ToolSpec = {
  slug: 'drum', lists: DRUM_UNITS, defaults: DRUM_DEFAULT_UNITS, main: ['vt'],
  hint: 'levels-from is used for a vertical drum only. Q is used with flows = one, Qin and Qout with flows = two. Without "flows", one is used.',
  run: (c, units, values) => runDrum({ orient: c.orient as Orientation, datum: c.datum as Datum, head: c.head as HeadId, flow: c.flow as 'one', units: units as Record<DrumCat, string>, values }),
  hide: (key, c) => c.orient === 'vertical' && /^(hh|h|n|l|ll)-a$/.test(key),   // same as the surface; the page hides it too
  about: 'Calculates volumes, liquid areas and hold-up / surge times of a horizontal or vertical drum of GIVEN diameter and length. It does not choose a size: to size a drum, get the required times and flow from the user, run the tool with several trial sizes, and report which runs meet the times. Levels and flow are optional; times need levels and flow.',
  words: 'vessel tank separator accumulator reflux size sizing volume level holdup residence time horizontal vertical',
  fields: [
    { kind: 'choice', name: 'orientation', key: 'orient', label: 'Orientation', required: always, default: 'horizontal', options: [opt('horizontal', 'Horizontal'), opt('vertical', 'Vertical')] },
    { kind: 'choice', name: 'levels-from', key: 'datum', label: 'Levels measured from', default: 'tangent', required: (_, given) => LEVEL_KEYS.some((k) => given.has(k)), when: (c) => c.orient === 'vertical', options: [opt('tangent', 'Bottom tangent line'), opt('bottom', 'Bottom of head')] },
    { kind: 'choice', name: 'heads', key: 'head', label: 'Heads', required: always, default: 'ell21', options: HEADS.map((h) => opt(h.id, h.label)) },
    { kind: 'choice', name: 'flows', key: 'flow', label: 'Flow rates', default: 'one', options: [opt('one', 'One rate (in = out)'), opt('two', 'Inflow and outflow')] },
    { ...len('D', 'D', 'Inside diameter'), required: always, limits: 'above 0' }, { ...len('L', 'L', 'Length, tangent to tangent'), required: always, limits: '0 or more' },
    len('HHLL', 'hh', 'High-high liquid level'), len('HLL', 'h', 'High liquid level'), len('NLL', 'n', 'Normal liquid level'),
    len('LLL', 'l', 'Low liquid level'), len('LLLL', 'll', 'Low-low liquid level'),
    flow('Q', 'q', 'Draw-off / surge flow rate', 'one'), flow('Qin', 'qin', 'Inflow', 'two'), flow('Qout', 'qout', 'Outflow (draw-off)', 'two'),
  ],
  outUnits: [drumOut('unit-volume', 'vol', 'Volumes'), drumOut('unit-area', 'area', 'Areas'), drumOut('unit-time', 'time', 'Times')],
  outputs: [
    { key: 'ld', label: 'Slenderness L/D' }, { key: 'hd', label: 'Head depth', group: 'len' }, { key: 'ov', label: 'Overall length', group: 'len' },
    { key: 'vh', label: 'Volume of one head', group: 'vol' }, { key: 'vs', label: 'Volume of the shell', group: 'vol' }, { key: 'vt', label: 'Total volume', group: 'vol' },
    ...DRUM_LEVELS.flatMap(([k, ab]): OutSpec[] => [{ key: `${k}-v`, label: `Liquid volume up to ${ab}`, group: 'vol' }, { key: `${k}-a`, label: `Liquid cross section at ${ab}`, group: 'area' }, { key: `${k}-s`, label: `Liquid surface at ${ab}`, group: 'area' }]),
    { key: 'vap-h', label: 'Vapour space height above HLL', group: 'len' }, { key: 'vap-v', label: 'Vapour space volume above HLL', group: 'vol' },
    { key: 'vap-a', label: 'Vapour cross section above HLL', group: 'area' }, { key: 'vap-s', label: 'Vapour space area above HLL', group: 'area' },
    ...DRUM_PAIRS.flatMap(([a, b, basis]): OutSpec[] => {
      const ab = (k: string) => DRUM_LEVELS.find((l) => l[0] === k)![1], what = PAIR_NAMES[`${a}-${b}`];
      return [{ key: `${a}-${b}-v`, label: `${what}, ${ab(b)} to ${ab(a)}, volume`, group: 'vol' }, { key: `${a}-${b}-t`, label: `${what}, ${ab(b)} to ${ab(a)}, time at the ${basis === 'in' ? 'inflow, outlet blocked' : 'outflow, inflow lost'}`, group: 'time' }];
    }),
  ],
};
