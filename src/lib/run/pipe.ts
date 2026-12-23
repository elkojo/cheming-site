// Pipe selection, roughness and fittings, shared by the tools with a line in them (Pressure Loss, Two-Phase, RO).
import { FITTINGS } from '../calc/pressure1p.ts';
import { id, pipe, SCHEDULES, schedulesFor, SIZES, type Pipe, type Schedule } from '../calc/pipes.ts';
import type { Unit } from '../calc/units.ts';
import { opt, type Choice, type Given, type Num } from './spec.ts';
import { fmt, sheet, type Values } from './types.ts';

export const units = (pairs: [string, number][]): Unit[] => pairs.map(([label, f]) => ({ label, f }));
const FT = 0.3048, IN = 0.0254, LB = 0.45359237;
export const LEN = units([['mm', 1e-3], ['m', 1], ['in', IN], ['ft', FT]]);
export const LONG = units([['m', 1], ['km', 1e3], ['ft', FT], ['mi', 1609.344]]);
export const ROUGH = units([['mm', 1e-3], ['µm', 1e-6], ['m', 1], ['in', IN], ['ft', FT]]);
export const AREA = units([['mm²', 1e-6], ['cm²', 1e-4], ['m²', 1], ['in²', IN ** 2], ['ft²', FT ** 2]]);
export const VEL = units([['m/s', 1], ['ft/s', FT]]);
export const MOM = units([['Pa', 1], ['kg/(m·s²)', 1], ['lbm/(ft·s²)', LB / FT]]);

export interface Line { nps: string; /** 'own' = typed inside diameter */ sched: string }
type Sheet = ReturnType<typeof sheet<string>>;

/** Inside diameter in m from size + schedule (filled in) or as typed. */
export function readPipe(s: Sheet, { nps, sched }: Line, key: string): { d: number; p?: Pipe } {
  if (sched === 'own') return { d: s.read(key, (x) => x > 0) };
  const p = pipe(nps, sched as Schedule), d = p ? id(p) * IN : NaN;
  s.fill(key, d);
  return { d, p };
}

/** Σ n·Le/D of the fittings with a valid number. */
export function readFittings(s: Sheet, values: Values): { nld: number; fitOk: boolean } {
  let sum = 0, bad = false;
  FITTINGS.forEach(([, le], i) => {
    const n = values[`fit${i}`] ?? 0;
    s.invalid[`fit${i}`] = !(Number.isInteger(n) && n >= 0);
    if (s.invalid[`fit${i}`]) { s.bad = true; bad = true; } else sum += n * le;
  });
  return { nld: sum, fitOk: !bad };
}

// ── inputs for links and the AI Connector ──
/** Size + schedule, or the inside diameter. `D` = the field for the diameter. */
export const pipeFields = (D: Num): (Choice | Num)[] => {
  const std = (c: Record<string, string>) => c.pipe === 'std', unused = `give either NPS and schedule or ${D.name}`;
  return [
    { kind: 'choice', name: '', key: 'pipe', label: '', options: [], default: '', infer: (g: Given) => (g.has(D.key) ? 'own' : 'std') },
    { kind: 'choice', name: 'NPS', key: 'nps', label: 'Nominal pipe size, in', options: SIZES.map((x) => opt(x.nps, x.nps)), default: '8', when: std, unused, required: () => true },
    { kind: 'choice', name: 'schedule', key: 'sched', label: `Schedule, ASME B36.10M / B36.19M (or give ${D.name} instead of NPS and schedule)`, options: SCHEDULES.map((x) => opt(x, x)), optionsFor: (c) => schedulesFor(c.nps).map((x) => opt(x, x)), default: '40', when: std, unused, required: () => true },
    { ...D, when: (c) => c.pipe === 'own', unused },
  ];
};
/** Schedule selector of the page for the choices of a link. */
export const lineOf = (c: Record<string, string>): Line => ({ nps: c.nps, sched: c.pipe === 'own' ? 'own' : c.sched });

const FIT = ['elbow45-sr', 'elbow45-lr', 'elbow90-sr', 'elbow90-lr', 'bend90-4D', 'bend90-5D', 'mitre90-2', 'mitre90-3', 'mitre90-4', 'tee-branch', 'tee-run', 'globe', 'angle-valve', 'plug-cock', 'gate', 'ball-full', 'ball-reduced', 'butterfly',
  'check-swing', 'check-ball', 'check-compact-1in', 'check-compact-2in', 'check-nonslam', 'check-double-2in', 'check-double-3in', 'check-double-8in', 'check-double-24in', 'check-double-26in'];
export const fittingFields: Num[] = FITTINGS.map(([label, le], i) => ({ kind: 'number', name: FIT[i], key: `fit${i}`, label, limits: `whole number of pieces, Le/D ${le}` }));
export const noFittings = (values: Values) => (FITTINGS.some((_, i) => values[`fit${i}`] !== undefined) ? [] : ['Fittings and valves: none']);
export const ROUGH_HINT = 'Roughness of new pipe after Moody 1944 (from the tool), in mm: drawn tubing, glass, plastic 0.00152; commercial steel 0.0457; galvanized iron 0.152; asphalted cast iron 0.122; cast iron 0.259; concrete 0.305 to 3.05.';
