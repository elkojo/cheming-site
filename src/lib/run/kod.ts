// Knock-out drum: input checks, results and warnings, shared by the page (KodCalc.astro) and the AI Connector.
import { HEADS, type HeadId } from '../calc/drum.ts';
import { designSearch, gasDensity, kDerate, K_TABLE, liquidVolume, mistVelocity, nozzle, rate, settling, sonic, tanDiameter, type Drum, type RateOut } from '../calc/kod.ts';
import { KOD_DEFAULT_UNITS, KOD_UNITS, shortUnit, type KodCat } from '../calc/kod-units.ts';
import { id as pipeId, pipe, SCHEDULES, schedulesFor, SIZES, type Schedule } from '../calc/pipes.ts';
import { formatSig, fromSI } from '../calc/units.ts';
import { always, builder, is, opt, type Choice, type Given, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

export const KOD_CAT: Record<string, KodCat> = {
  p: 'p', T: 'temp', mu: 'mu', rhoL: 'rho', Dp: 'dp', D: 'len', L: 'len', LLL: 'len', NLL: 'len', HLL: 'len', Ls: 'len', W: 'mflow',
  H1min: 'len', rhoD: 'rho', Wdraw: 'mflow', Wsurge: 'mflow', tSurgeMin: 'time', tHoldMin: 'time', Vslop: 'vol', momMax: 'mom', Kmist: 'vel', step: 'len', Dmax: 'len',
};
const PATM = 101325;

export interface KodRunInput {
  head: HeadId; /** vapour passes */ n: number; mist: boolean;
  /** NPS and schedule */ inlet: [string, string]; outlet: [string, string];
  units: Record<KodCat, string>; values: Values;
}
export interface KodRun extends RunResult {
  view?: { drum: Drum; LLL: number; NLL: number; HLL: number; n: number; r?: RateOut; Ut: number };
  /** smallest drum, m */ des?: { D: number; L: number };
  renote: string;
}

export function runKod({ head, n, mist, inlet, outlet, units, values }: KodRunInput): KodRun {
  const s = sheet(KOD_UNITS, units, KOD_CAT, values), { read, show, warn } = s, pos = (x: number) => x > 0, any0 = (x: number) => x >= 0;
  const len = (x: number) => `${fmt(fromSI(s.unit('len'), x))} ${shortUnit(units.len)}`, time = (x: number) => `${fmt(fromSI(s.unit('time'), x))} ${units.time}`;
  // 1
  const p = read('p', pos), T = read('T', pos), M = read('M', pos), Z = read('Z', pos), mu = read('mu', pos), rhoL = read('rhoL', pos), Dp = read('Dp', pos);
  const rhoG = [p, T, M, Z].every(Number.isFinite) ? gasDensity(p, T, M, Z) : NaN;
  show('rhoG', rhoG, 'rho');
  if (rhoL <= rhoG) warn('1', 'The liquid must be denser than the vapour.');
  const st = [rhoG, rhoL, Dp, mu].every(Number.isFinite) && rhoL > rhoG ? settling(rhoG, rhoL, Dp, mu) : undefined;
  show('X', st?.X); show('Re', st?.Re); show('C', st?.C); show('Ut', st?.Ut, 'vel'); show('K', st?.K, 'vel');
  if (st?.outside) warn('1', 'Reynolds number above 10⁶: outside the standard drag curve.');
  const renote = st && st.Re > 100 ? `Re = ${fmt(st.Re)}: above about 100, drops deform and settle somewhat slower than rigid spheres (Perry); API's method treats them as spheres.` : '';
  if (Dp > 0 && (Dp < 300e-6 || Dp > 600e-6)) warn('1', 'API RP 521 bases flare knock-out drums on droplets of 300–600 µm.');
  // 2
  const D = read('D', pos), L = read('L', pos), LLL = read('LLL', any0), NLL = read('NLL', any0), HLL = read('HLL', pos), LsIn = read('Ls', pos), W = read('W', pos);
  const fH1 = read('fH1', (x) => x >= 0 && x < 1), H1min = read('H1min', any0);
  const drum: Drum | undefined = D > 0 && L > 0 ? { head, D, L } : undefined;
  for (const [k, v] of [['LLL', LLL], ['NLL', NLL], ['HLL', HLL]] as const) if (D > 0 && v > D) { s.wrong(k); warn('2', `${k} is above the top of the drum.`); }
  if (LLL >= NLL || NLL >= HLL) warn('2', 'The levels should rise LLL < NLL < HLL.');
  const r: RateOut | undefined = drum && HLL < D && W > 0 && rhoG > 0 && st ? rate({ drum, LLL, NLL, HLL, W, rhoG, Ut: st.Ut, n, Ls: Number.isFinite(LsIn) ? LsIn : undefined }) : undefined;
  show('H1', r?.H1, 'len'); show('Av', r?.Av, 'area'); show('Q', r?.Q, 'vflow'); show('Uh', r?.Uh, 'vel');
  show('Th', r?.Th, 'ts'); show('Tt', r?.Tt, 'ts'); show('util', r?.util, undefined, 100); show('Lmin', r?.Lmin, 'len');
  const h1 = Math.max((fH1 || 0) * D, H1min || 0);
  if (r && r.util < 1) warn('2', `Utilization ${fmt(r.util * 100)} % below 100 %: the droplets do not reach HLL before the outlet. Longer or larger drum (API needs at least ${len(r.Lmin)}), lower HLL, or two passes.`);
  if (r && D > 0 && r.H1 < h1 - 1e-12) warn('2', `Vapour space ${len(r.H1)} below your minimum (${len(h1)}).`);
  if (D > 0 && L > 0 && (L / D < 2.5 || L / D > 5)) warn('2', `L/D = ${fmt(L / D)}: horizontal separators normally have L/D of 2.5–5 (GPSA).`);
  // 3
  const rhoD = read('rhoD', pos), Wdraw = read('Wdraw', pos), Wsurge = read('Wsurge', pos), tSurgeMin = read('tSurgeMin', any0), tHoldMin = read('tHoldMin', any0), Vslop = read('Vslop', any0);
  const V = (h: number) => (drum && h >= 0 && h <= D ? liquidVolume(drum, h) : NaN);
  const Vhold = V(NLL) - V(LLL), Vsurge = V(HLL) - V(NLL), tHold = Vhold * rhoD / Wdraw, tSurge = Vsurge * rhoD / Wsurge;
  show('Vhold', Vhold, 'vol'); show('tHold', tHold, 'time'); show('Vsurge', Vsurge, 'vol'); show('tSurge', tSurge, 'time'); show('VLLL', V(LLL), 'vol');
  if (tSurge < tSurgeMin) warn('3', `Surge time ${time(tSurge)} is shorter than the required holdup (${time(tSurgeMin)}).`);
  if (tHold < tHoldMin) warn('3', `Holding time ${time(tHold)} is shorter than your limit.`);
  if (Vslop > 0 && V(LLL) < Vslop) warn('3', 'The slop and drain volume does not fit below LLL.');
  // 4, shown with 4 digits
  const kk = read('kk', (x) => x > 0.5 && x < 3), machMax = read('machMax', pos), momMax = read('momMax', pos), c = [kk, T, M, Z].every(Number.isFinite) ? sonic(kk, T, M, Z) : NaN;
  show('c', c, 'vel');
  for (const [o, [nps, sch], q] of [['In', inlet, r?.Q], ['Out', outlet, r && r.Q / n]] as const) {
    const pp = pipe(nps, sch as Schedule), z = pp && q && c > 0 ? nozzle(q, pipeId(pp) * 0.0254, c, rhoG) : undefined;
    const s4 = (k: string, x: number | undefined, cat?: KodCat) => s.say(k, x === undefined || !Number.isFinite(x) ? undefined : formatSig(cat ? fromSI(s.unit(cat), x) : x, 4, false));
    s4(`v${o}`, z?.v, 'vel'); s4(`m${o}`, z?.mach); s4(`r${o}`, z?.rv2, 'mom');
    if (z && z.mach > machMax) warn('4', `${o === 'In' ? 'Inlet' : 'Outlet'} nozzle at Mach ${fmt(z.mach)}, above your limit.`);
    if (z && o === 'In' && z.rv2 > momMax) warn('4', `Inlet momentum ${fmt(fromSI(s.unit('mom'), z.rv2))} ${units.mom} above your limit.`);
  }
  // 5
  if (mist) {
    const K = read('Kmist', pos), f = p > 0 ? kDerate(p - PATM) : NaN, Vm = K > 0 && f > 0 && rhoL > rhoG ? f * mistVelocity(K, rhoL, rhoG) : NaN;
    show('derate', f, undefined, 100); show('Vmist', Vm, 'vel'); show('Amist', r && Vm > 0 ? r.Q / Vm : undefined, 'area');
  }
  // 6
  const ratio = read('ratio', pos), step = read('step', pos), Dmax = read('Dmax', pos);
  let des: KodRun['des'];
  if (drum && st && W > 0 && rhoG > 0 && [ratio, step, Dmax].every(Number.isFinite) && HLL < D && Dmax / step <= 2000) {
    const x = designSearch({ head, ratio, fLLL: LLL / D, fNLL: NLL / D, fHLL: HLL / D, fH1: fH1 || 0, H1min: H1min || 0, W, rhoG, Ut: st.Ut, n,
      surgeQ: Wsurge / rhoD, surgeMin: tSurgeMin, drawQ: Wdraw / rhoD, holdMin: tHoldMin, step, Dmax });
    if (x.ok) des = { D: x.D, L: x.L }; else warn('6', 'No diameter up to the largest one tried meets every check.');
  }
  show('Ddes', des?.D, 'len'); show('Ldes', des?.L, 'len');
  // 7
  show('Dtan', st && W > 0 ? tanDiameter(W, rhoL, rhoG, M, p, T) : undefined, 'len');
  return { ...s.result(), des, renote, view: drum && HLL < D ? { drum, LLL, NLL, HLL, n, r, Ut: st?.Ut ?? NaN } : undefined };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(KOD_UNITS, KOD_DEFAULT_UNITS), need = { required: always, limits: 'above 0' }, level = { required: always, limits: '0 or more, below D' };
const liq = is('liq', 'yes'), noz = is('noz', 'yes'), des = is('des', 'yes'), mist = is('mist', 'yes'), holdup = (_: unknown, g: Given) => g.has('Wdraw') || g.has('Wsurge');
const nozzleFields = (o: string, name: string, nps: string, sch: string): Choice[] => [
  { kind: 'choice', name: `NPS-${name}`, key: `n${o}`, label: `Nominal size of the ${name}let nozzle, in`, options: SIZES.filter((x) => x.value >= 1).map((x) => opt(x.nps, x.nps)), default: nps, when: noz, required: always, unused: 'the nozzle check needs k' },
  { kind: 'choice', name: `schedule-${name}`, key: `s${o}`, label: `Schedule of the ${name}let nozzle`, options: SCHEDULES.map((x) => opt(x, x)), optionsFor: (c) => schedulesFor(c[`n${o}`]).map((x) => opt(x, x)), default: sch, when: noz, required: always, unused: 'the nozzle check needs k' },
];
export const kodSpec: ToolSpec = {
  slug: 'kod', lists: KOD_UNITS, defaults: KOD_DEFAULT_UNITS, fixedAtm: true, main: ['util'], none: 'The drum cannot be checked: HLL must be below the diameter and the liquid denser than the vapour',
  about: 'Horizontal flare knock-out drum by API RP 521 (1997): droplet dropout velocity, vapour space and length needed for a given drum, liquid holdup and surge times, nozzle velocities, an optional mist eliminator check and the smallest drum for the same level fractions. Checks a drum of given size; not for vertical drums or three-phase separation.',
  words: 'knock-out knockout drum ko flare separator droplet settling dropout holdup horizontal vessel liquid mist eliminator demister souders brown',
  hint: `Liquid holdup needs rho-drum with W-out and/or W-in. The nozzle check needs k and the four nozzle inputs. The smallest drum needs L/D. Mist eliminator K from GPSA (m/s): ${K_TABLE.map((x) => `${x.dev.toLowerCase()} ${x.K[0]} to ${x.K[1]}`).join('; ')}.`,
  fields: [
    inferred('liq', (g) => (g.has('Wdraw') || g.has('Wsurge') ? 'yes' : 'no')), inferred('noz', (g) => (g.has('kk') ? 'yes' : 'no')), inferred('des', (g) => (g.has('ratio') ? 'yes' : 'no')),
    num('p', 'p', 'Operating pressure', 'p', { required: always, limits: 'above 0 absolute' }), num('T', 'T', 'Temperature', 'temp', { required: always, limits: 'above absolute zero' }), num('M', 'M', 'Molar mass of the vapour', 'kg/kmol|g/mol', need), num('Z', 'Z', 'Compressibility factor', '', { default: '1', limits: 'above 0' }),
    num('mu', 'mu', 'Vapour viscosity', 'mu', need), num('rho-liquid', 'rhoL', 'Liquid (droplet) density', 'rho', { required: always, limits: 'above the vapour density' }), num('droplet', 'Dp', 'Droplet diameter; API: 300 to 600 µm', 'dp', { default: '500 µm', limits: 'above 0' }),
    pick('passes', 'n', 'Vapour passes', [['1', 'One (inlet at one end)'], ['2', 'Two (centre inlet or outlet)']], '1'), pick('heads', 'head', 'Heads', HEADS.map((h): [string, string] => [h.id, h.label]), 'ell21'),
    num('D', 'D', 'Drum inside diameter', 'len', need), num('L', 'L', 'Length, tangent to tangent', 'len', need), num('LLL', 'LLL', 'Low liquid level above the bottom', 'len', level), num('NLL', 'NLL', 'Normal liquid level', 'len', level), num('HLL', 'HLL', 'High liquid level', 'len', { required: always, limits: 'above 0, below D' }),
    num('Ls', 'Ls', 'Inlet-to-outlet distance per pass; left out = L / passes', 'len', { limits: 'above 0' }), num('W', 'W', 'Vapour flow', 'mflow', need),
    num('space-min', 'fH1', 'Smallest vapour space as a fraction of D (your limit)', '', { default: '0.2', limits: '0 or more, below 1' }), num('space-min-height', 'H1min', 'Smallest vapour space, height (your limit)', 'len', { default: '300 mm', limits: '0 or more' }),
    num('rho-drum', 'rhoD', 'Density of the liquid in the drum', 'rho', { required: holdup, limits: 'above 0' }), num('W-out', 'Wdraw', 'Liquid draw-off (pump-out)', 'mflow', { limits: 'above 0' }), num('W-in', 'Wsurge', 'Liquid arriving with the release', 'mflow', { limits: 'above 0' }),
    num('t-surge', 'tSurgeMin', 'Required liquid holdup; API: 20 to 30 min', 'time', { default: '30 min', defaultWhen: liq, limits: '0 or more' }), num('t-hold', 'tHoldMin', 'Required holding time (your limit)', 'time', { default: '5 min', defaultWhen: liq, limits: '0 or more' }), num('V-slop', 'Vslop', 'Slop and drain volume below LLL', 'vol', { limits: '0 or more' }),
    num('k', 'kk', 'Ratio of specific heats cp/cv, for the nozzle check', '', { limits: 'between 0.5 and 3' }), ...nozzleFields('In', 'in', '18', '20'), ...nozzleFields('Out', 'out', '14', '30'),
    num('Mach-max', 'machMax', 'Mach limit of the nozzles (your limit)', '', { default: '0.7', defaultWhen: noz, limits: 'above 0' }), num('momentum-max', 'momMax', 'Inlet momentum limit', 'mom', { limits: 'above 0' }),
    pick('mist', 'mist', 'Mist eliminator', [['none', 'None'], ['yes', 'Check one']], 'none'), num('K-mist', 'Kmist', 'Design K of the mist eliminator', 'vel', { when: mist, required: always, limits: 'above 0' }),
    num('L/D', 'ratio', 'Length / diameter for the smallest drum; GPSA: 2.5 to 5', '', { limits: 'above 0' }), num('D-step', 'step', 'Diameter step for the smallest drum', 'len', { default: '50 mm', defaultWhen: des, limits: 'above 0' }), num('D-max', 'Dmax', 'Largest diameter tried', 'len', { default: '6000 mm', defaultWhen: des, limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-length', 'len', 'Lengths'), outUnit('unit-velocity', 'vel', 'Velocities'), outUnit('unit-area', 'area', 'Areas'), outUnit('unit-Q', 'vflow', 'Volume flow'), outUnit('unit-volume', 'vol', 'Volumes'), outUnit('unit-time', 'time', 'Holding and surge times'), outUnit('unit-t', 'ts', 'Residence and dropout times'), outUnit('unit-momentum', 'mom', 'Momentum'), outUnit('unit-density', 'rho', 'Vapour density')],
  outputs: outs([
    ['rhoG', 'Vapour density', 'rho'], ['X', 'Drag coefficient × Re²'], ['Re', 'Droplet Reynolds number'], ['C', 'Drag coefficient'], ['Ut', 'Dropout velocity', 'vel'], ['K', 'Equivalent K factor', 'vel'],
    ['H1', 'Vapour space (disengagement height)', 'len'], ['Av', 'Vapour flow area above HLL', 'area'], ['Q', 'Vapour volume flow', 'vflow'], ['Uh', 'Horizontal vapour velocity', 'vel'], ['Th', 'Residence time', 'ts'], ['Tt', 'Dropout time', 'ts'], ['util', 'Utilization (100 % or more is needed)', '%'], ['Lmin', 'Required length', 'len'],
    ['Vhold', 'Holding volume, LLL to NLL', 'vol'], ['tHold', 'Holding time at the draw-off', 'time'], ['Vsurge', 'Surge volume, NLL to HLL', 'vol'], ['tSurge', 'Surge time at the release', 'time'], ['VLLL', 'Volume below LLL', 'vol'],
    ['c', 'Speed of sound', 'vel'], ['vIn', 'Inlet nozzle: velocity', 'vel'], ['mIn', 'Inlet nozzle: Mach'], ['rIn', 'Inlet nozzle: momentum', 'mom'], ['vOut', 'Outlet nozzle: velocity', 'vel'], ['mOut', 'Outlet nozzle: Mach'], ['rOut', 'Outlet nozzle: momentum', 'mom'],
    ['derate', 'Mist eliminator: pressure derating', '%'], ['Vmist', 'Mist eliminator: allowable face velocity', 'vel'], ['Amist', 'Mist eliminator: required face area', 'area'], ['Ddes', 'Smallest drum: diameter', 'len'], ['Ldes', 'Smallest drum: length', 'len'], ['Dtan', 'Quick estimate of the diameter (Tan)', 'len'],
  ]),
  run: (c, units, values) => {
    const r = runKod({ head: c.head as HeadId, n: +c.n, mist: c.mist === 'yes', inlet: [c.nIn, c.sIn], outlet: [c.nOut, c.sOut], units: units as Record<KodCat, string>, values });
    if (r.renote) r.warnings.push(r.renote);
    return r;
  },
};
