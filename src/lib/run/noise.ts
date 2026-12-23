// Noise: input checks, results and warnings, shared by the page (NoiseCalc.astro) and the AI Connector.
import { combine, distanceFor, fig23, FIG23_RANGE, halfWc2, L30, Lp, sonic } from '../calc/noise.ts';
import { NO_DEFAULT_UNITS, NO_UNITS, type NoCat } from '../calc/noise-units.ts';
import { atPT } from '../calc/steam.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

export const NO_CAT: Record<string, NoCat> = { T: 'temp', P1: 'p', P2: 'p', W: 'mflow', r: 'len' };
const M_WATER = 18.015268;

export interface NoiseRunInput { gas: 'typed' | 'steam'; hemi: boolean; units: Record<NoCat, string>; values: Values }
export interface NoiseRun extends RunResult { PR?: number; /** level at 30 m, spreading, distance, level of interest */ dist?: [number, boolean, number | undefined, number | undefined] }

export function runNoise({ gas, hemi, units, values }: NoiseRunInput): NoiseRun {
  const s = sheet(NO_UNITS, units, NO_CAT, values), { read, show, warn } = s, pos = (x: number) => x > 0;
  const T = read('T', pos), P1 = read('P1', pos), P2 = read('P2', pos);
  let k: number, M: number;
  if (gas === 'steam') {
    k = NaN; M = M_WATER;
    if (P1 > 0 && T > 0) {
      try { const x = atPT(P1, T); if (x.phase === 'liquid') warn('1', 'Below the saturation temperature at P₁: water, not steam.'); else k = x.props.kappa; }
      catch { warn('1', 'Outside the IAPWS-IF97 range (up to 800 °C and 1 000 bar).'); }
    }
    s.fill('k', k); s.fill('M', M);
  } else { k = read('k', (x) => x > 0.5 && x < 3); M = read('M', pos); }
  const c = k > 0 && T > 0 && M > 0 ? sonic(k, T, M) : NaN, PR = P1 / P2;
  show('c', c, 'vel'); show('PR', PR);
  if (PR <= 1) warn('2', 'P₁ must be above P₂.');
  const W = read('W', pos), L = PR > 1 ? fig23(PR) : NaN, l30 = L30(L, W, c);
  show('L', L); show('P', halfWc2(W, c)); show('L30', l30);
  if (PR > 1 && (PR < FIG23_RANGE[0] || PR > FIG23_RANGE[1])) warn('2', `PR = ${fmt(PR)} is outside API Fig. 23 (1.5–10); the line is extended.${PR > 10 ? ' Above about PR 3 the level hardly changes (choked flow).' : ''}`);
  const r = read('r', pos), Lmax = read('Lmax', () => true), lp = Number.isFinite(l30) && r > 0 ? Lp(l30, r, hemi) : NaN;
  show('Lp', lp); show('rmax', Number.isFinite(l30) && Number.isFinite(Lmax) ? distanceFor(l30, Lmax, hemi) : NaN, 'len');
  if (r > 305) warn('3', 'Beyond about 305 m, absorption by the air may lower the level somewhat (API, not included).');
  const others = ['S1', 'S2', 'S3'].map((x) => read(x, () => true)).filter(Number.isFinite);
  show('Lthis', lp); show('Ltot', Number.isFinite(lp) ? combine([lp, ...others]) : NaN);
  return { ...s.result(), PR: PR > 1 ? PR : undefined, dist: Number.isFinite(l30) ? [l30, hemi, r > 0 ? r : undefined, Number.isFinite(Lmax) ? Lmax : undefined] : undefined };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, outUnit, outs } = builder(NO_UNITS, NO_DEFAULT_UNITS), need = { required: always, limits: 'above 0' }, abs = { required: always, limits: 'above 0 absolute' };
export const noiseSpec: ToolSpec = {
  slug: 'noise', lists: NO_UNITS, defaults: NO_DEFAULT_UNITS, fixedAtm: true, main: ['L30'],
  about: 'Noise of a relief valve or vent discharging to the atmosphere per API RP 521 (1997): sound pressure level at 30 m from the point of discharge and at any distance, the distance for a given level, and several sources at one point. Overall levels, not A-weighted; no absorption by air, no barriers or silencers. Not for noise inside pipes or of machines.',
  words: 'sound decibel dB level relief valve vent discharge atmosphere blow-off steam distance silencer',
  hint: 'P1 is upstream of the valve, P2 downstream while relieving. For steam choose gas = steam: k and M are then calculated. The other sources are levels at the same point r.',
  fields: [
    pick('gas', 'gas', 'Gas data', [['typed', 'Typed k and M'], ['steam', 'Steam (IAPWS-IF97)']], 'typed'),
    num('k', 'k', 'Ratio of specific heats cp/cv', '', { required: always, when: is('gas', 'typed'), limits: 'between 0.5 and 3' }), num('T', 'T', 'Gas temperature at the valve', 'temp', { required: always, limits: 'above absolute zero' }), num('M', 'M', 'Molar mass', 'kg/kmol|g/mol', { ...need, when: is('gas', 'typed') }),
    num('P1', 'P1', 'Pressure upstream of the valve', 'p', abs), num('P2', 'P2', 'Pressure downstream while relieving', 'p', { ...abs, limits: 'above 0 absolute, below P1' }), num('W', 'W', 'Mass flow', 'mflow', need),
    pick('spreading', 'hemi', 'Spreading', [['sph', 'Spherical'], ['hemi', 'Hemispherical, +3 dB']], 'sph'), num('r', 'r', 'Distance from the point of discharge', 'len', { limits: 'above 0' }), num('Lmax', 'Lmax', 'Level of interest, to get the distance where the level falls to it', 'dB'),
    ...[1, 2, 3].map((i) => num(`source${i}`, `S${i}`, `Level of another source ${i} at the same point`, 'dB')),
  ],
  outUnits: [outUnit('unit-distance', 'len', 'Distances'), outUnit('unit-velocity', 'vel', 'Speed of sound')],
  outputs: outs([['k', 'Ratio of specific heats'], ['M', 'Molar mass', 'kg/kmol'], ['c', 'Speed of sound', 'vel'], ['PR', 'Pressure ratio P1/P2'], ['L', 'Level from API Fig. 23', 'dB'], ['P', 'Reference power ½·W·c²', 'W'], ['L30', 'Sound pressure level at 30 m', 'dB'],
    ['Lp', 'Sound pressure level at r', 'dB'], ['rmax', 'Distance where the level falls to the level of interest', 'len'], ['Ltot', 'Combined level of all sources at r', 'dB']]),
  hide: (k, _, v) => k === 'Ltot' && ['S1', 'S2', 'S3'].every((x) => v[x] === undefined),
  run: (c, units, values) => runNoise({ gas: c.gas as 'typed', hemi: c.hemi === 'hemi', units: units as Record<NoCat, string>, values }),
};
