// Flare Stack: input checks, results and warnings, shared by the page (FlareCalc.astro) and the AI Connector.
import { diameterFor, distanceFor, exitVelocity, flame, heightFor, machOf, PATM, purgeFlow, radiationAt, sonic, steamRate, support, type Flame, type Gas, type Rad } from '../calc/flare.ts';
import { FL_DEFAULT_UNITS, FL_UNITS, type FlCat } from '../calc/flare-units.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

export const FL_CAT: Record<string, FlCat> = { W: 'mflow', T: 'temp', dp: 'dp', LHV: 'lhv', d: 'dia', uw: 'vel', K0: 'flux', Hg: 'len', K1: 'flux', K2: 'flux', r2: 'len', h2: 'len', vp: 'vel' };

export interface FlareState {
  /** tip diameter from the Mach number, or given */
  tip: string;
  /** transmittance: bs = Brzustowski & Sommer, one = 1 */
  tau: string;
  /** stack height required for the allowed radiation, or given */
  hmode: string;
  steam: string; /** F - 20 % with steam */ fsteam: string; seal: string;
}
export interface FlareRunInput { st: FlareState; units: Record<FlCat, string>; values: Values }
export interface FlareRun extends RunResult { /** for sketch and chart, SI */ view?: { f: Flame; H: number; d: number; r2: number; h2: number; D1: number; D2: number; guy: number; r1: number; rad?: Rad; Kallow: number } }

export function runFlare({ st, units, values }: FlareRunInput): FlareRun {
  const s = sheet(FL_UNITS, units, FL_CAT, values), { read, show, warn } = s, pos = (x: number) => x > 0, any0 = (x: number) => x >= 0;
  // 1
  const W = read('W', pos), M = read('M', pos), T = read('T', pos), Z = read('Z', pos), k = read('k', (x) => x > 0.5 && x < 3), dp = read('dp', any0), LHV = read('LHV', pos);
  const g: Gas | undefined = [W, M, T, Z, k, dp].every(Number.isFinite) ? { W, M, T, Z, k, p2: PATM + dp } : undefined, Q = W * LHV;
  show('Q', Q, 'power'); show('Vq', g && g.W * g.Z * 8.314462618 * g.T / (g.p2 * g.M / 1000), 'vflow'); show('a', g && sonic(g), 'vel');
  // 2
  let d: number, Ma: number;
  if (st.tip === 'mach') { Ma = read('Ma', (x) => x > 0 && x <= 1.5); d = g && Ma > 0 ? diameterFor(g, Ma) : NaN; s.fill('d', d); }
  else { d = read('d', pos); Ma = g && d > 0 ? machOf(g, d) : NaN; s.fill('Ma', Ma); }
  show('uj', g && d > 0 ? exitVelocity(g, d) : NaN, 'vel');
  if (Ma > 1) warn('2', `Mach ${fmt(Ma)}: above sonic at the tip; the tip pressure rises (choked flow); use the pressure drop across the tip.`);
  else if (Ma > 0.5) warn('2', `Mach ${fmt(Ma)} is above 0.5, the usual limit for short emergency flows of low-pressure flares (API); acceptable for high-pressure flares.`);
  // 3
  const uw = read('uw', any0), f = g && d > 0 && Q > 0 && uw >= 0 ? flame(g, d, Q, uw) : undefined;
  show('L', f?.L, 'len'); show('ur', f?.u); show('fx', f && f.dx / f.L); show('fy', f && f.dy / f.L); show('Dx', f?.dx, 'len'); show('Dy', f?.dy, 'len');
  if (f && f.u > 1.2) warn('3', `u∞/uj = ${fmt(f.u)} beyond API Fig. 10 (up to about 1.2).`);
  // 4
  let F = read('F', (x) => x > 0 && x <= 1);
  if (st.steam === 'yes' && st.fsteam === 'yes') F *= 0.8;
  const RH = read('RH', (x) => x > 0 && x <= 100), K0 = read('K0', any0);
  const rad: Rad | undefined = Number.isFinite(F) && Q > 0 && RH > 0 && K0 >= 0 ? { F, Q, RH, tau: st.tau as Rad['tau'], K0 } : undefined;
  if (RH <= 10 && st.tau === 'bs') warn('4', 'Brzustowski & Sommer\'s transmittance was derived for relative humidity above 10 %.');
  // 5
  const r2 = read('r2', any0), h2 = read('h2', any0), r1 = f ? f.dx / 2 : NaN;
  let H: number, D1: number, D2: number, Kallow = NaN;
  show('r1', r1, 'len'); show('h1', f ? 0 : undefined, 'len');
  if (st.hmode === 'req') {
    const K1 = read('K1', pos), K2 = read('K2', pos), a = rad && f ? distanceFor(rad, K1) : undefined, b = rad && f ? distanceFor(rad, K2) : undefined;
    Kallow = K1;
    if (rad && K1 <= rad.K0) warn('5', 'The allowed radiation at POI 1 is not above the solar radiation.');
    D1 = a?.D ?? NaN; D2 = b?.D ?? NaN;
    const H1 = f && a ? heightFor(f, a.D, r1, 0) : NaN, H2 = f && b && r2 >= 0 && h2 >= 0 ? heightFor(f, b.D, r2, h2) : NaN;
    show('D1', D1, 'len'); show('D2', D2, 'len'); show('t1', a?.tau); show('t2', b?.tau);
    show('H1', H1, 'len'); show('H2', H2, 'len'); if (!Number.isFinite(H2) && f && b) s.outputs.H2 = 'not limiting';
    H = Math.max(Number.isFinite(H1) ? H1 : -Infinity, Number.isFinite(H2) ? H2 : -Infinity);
    if (!Number.isFinite(H)) H = NaN;
    s.say('g1', Number.isFinite(H) ? (H === H1 ? 'governing' : '–') : undefined); s.say('g2', Number.isFinite(H) ? (H === H2 ? 'governing' : '–') : undefined);
    if (H < 0) warn('5', 'The required height is negative: the radiation limits are met even with the tip at grade (check a ground flare).');
    for (const [D, lab] of [[D1, 'POI 1'], [D2, 'POI 2']] as const) if (st.tau === 'bs' && D > 0 && (D < 30 || D > 150)) warn('5', `${lab}: D = ${fmt(D)} m outside the 30–150 m range of the B & S transmittance.`);
  } else {
    H = read('Hg', pos);
    const a = f && rad && H > 0 ? radiationAt(f, rad, H, r1, 0) : undefined, b = f && rad && H > 0 && r2 >= 0 && h2 >= 0 ? radiationAt(f, rad, H, r2, h2) : undefined;
    D1 = a?.D ?? NaN; D2 = b?.D ?? NaN;
    show('D1', D1, 'len'); show('D2', D2, 'len'); show('t1', a?.tau); show('t2', b?.tau); show('Ka', a?.K, 'flux'); show('Kb', b?.K, 'flux');
    s.say('g1', a && b ? (a.K >= b.K ? 'higher' : '–') : undefined); s.say('g2', a && b ? (b.K > a.K ? 'higher' : '–') : undefined);
  }
  show('H', H, 'len');
  const sup = H > 0 ? support(H) : undefined;
  s.say('sup', sup?.kind); show('guy', sup?.guy, 'len');
  // 7
  show('Ws', W > 0 && M > 0 ? Math.max(0, steamRate(W, M)) : undefined, 'mflow'); show('ratio', W > 0 && M > 0 ? Math.max(0, 0.68 - 10.8 / M) : undefined);
  // 8
  const vp = st.seal === 'none' ? NaN : read('vp', pos);
  show('Qp', d > 0 && vp > 0 ? purgeFlow(d, vp) : undefined, 'vflow');
  return { ...s.result(), view: f && H > 0 && d > 0 ? { f, H, d, r2: r2 >= 0 ? r2 : 0, h2: h2 >= 0 ? h2 : 0, D1, D2, guy: sup?.guy ?? NaN, r1, rad, Kallow } : undefined };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(FL_UNITS, FL_DEFAULT_UNITS), need = { required: always, limits: 'above 0' };
const req = is('hmode', 'req');
export const flareSpec: ToolSpec = {
  slug: 'flare-stack', lists: FL_UNITS, defaults: FL_DEFAULT_UNITS, main: ['L'],
  about: 'Elevated flare by the simple method of API RP 521 (1997): tip diameter from a Mach number, flame length and tilt by wind, radiation at two points of interest (point 1 at grade under the flame, point 2 anywhere), and the stack height for an allowed radiation or the radiation for a given height; smokeless steam and seal purge. Not for ground flares, noise or dispersion.',
  words: 'flare stack height radiation heat flame length tip diameter mach wind api 521 purge steam smokeless',
  hint: 'Give Mach to get the tip diameter, or d. Give K1 (allowed radiation incl. solar) to get the height, or H to get the radiation. Point 2 needs r2 and h2 (and K2 with K1). API RP 521 (1997) radiation levels in kW/m²: 1.58 continuous exposure, 4.73 several minutes, 6.31 up to 1 minute, 9.46 a few seconds, 15.77 no people. F, fraction of heat radiated, in the tool\'s tables: hydrogen 0.09 to 0.17, methane 0.10 to 0.16, natural gas 0.19 to 0.23, butane 0.21 to 0.30 (API); vendor values are much lower and not interchangeable. Purge velocity: velocity seal 0.006 to 0.012 m/s, molecular seal 0.003 m/s.',
  fields: [
    inferred('tip', (g) => (g.has('d') && !g.has('Ma') ? 'given' : 'mach')), inferred('hmode', (g) => (g.has('Hg') && !g.has('K1') ? 'given' : 'req')),
    num('W', 'W', 'Relief rate', 'mflow', need), num('M', 'M', 'Molar mass of the gas', 'kg/kmol|g/mol', need), num('T', 'T', 'Gas temperature at the tip', 'temp', { required: always, limits: 'above absolute zero' }),
    num('Z', 'Z', 'Compressibility factor', '', { default: '1', limits: 'above 0' }), num('k', 'k', 'Ratio of specific heats cp/cv', '', { required: always, limits: 'between 0.5 and 3' }), num('dp', 'dp', 'Pressure drop across the tip', 'dp', { default: '0 kPa', limits: '0 or more' }),
    num('LHV', 'LHV', 'Lower heating value', 'lhv', need), num('Mach', 'Ma', 'Mach number at the tip (or give d)', '', { when: is('tip', 'mach'), required: always, limits: 'above 0, up to 1.5' }), num('d', 'd', 'Tip inside diameter', 'dia', { when: is('tip', 'given'), unused: 'give either Mach or d', limits: 'above 0' }),
    num('wind', 'uw', 'Design wind velocity', 'vel', { required: always, limits: '0 or more' }),
    pick('transmittance', 'tau', 'Transmittance of the air', [['bs', 'Brzustowski & Sommer'], ['one', '1 (no absorption)']], 'bs'), num('F', 'F', 'Fraction of heat radiated', '', { required: always, limits: 'above 0, up to 1' }),
    num('RH', 'RH', 'Relative humidity of the air', '%', { default: '40', limits: 'above 0, up to 100 %' }), num('K0', 'K0', 'Solar radiation', 'flux', { default: '1.02682 kW/m²', limits: '0 or more' }),
    num('H', 'Hg', 'Stack height, to get the radiation', 'len', { when: is('hmode', 'given'), unused: 'give either H or K1', limits: 'above 0' }), num('K1', 'K1', 'Allowed radiation at point 1, incl. solar (or give H)', 'flux', { when: req, required: always, limits: 'above the solar radiation' }),
    num('K2', 'K2', 'Allowed radiation at point 2, incl. solar', 'flux', { when: req, required: (_, g) => g.has('r2') || g.has('h2'), limits: 'above the solar radiation' }),
    num('r2', 'r2', 'Point 2: horizontal distance from the stack', 'len', { required: (_, g) => g.has('h2') || g.has('K2'), limits: '0 or more' }), num('h2', 'h2', 'Point 2: elevation above grade', 'len', { required: (_, g) => g.has('r2') || g.has('K2'), limits: '0 or more' }),
    pick('steam', 'steam', 'Steam-assisted', [['no', 'No'], ['yes', 'Yes']], 'no'), pick('steam-lowers-F', 'fsteam', 'Effect of steam on F', [['no', 'F as given'], ['yes', 'F - 20 % (API, at about 0.3 kg/kg)']], 'no', { when: is('steam', 'yes') }),
    pick('seal', 'seal', 'Purge-reduction seal', [['velocity', 'Velocity seal'], ['molecular', 'Molecular seal'], ['none', 'None']], 'none'), num('purge-velocity', 'vp', 'Purge velocity in the tip', 'vel', { when: is('seal', 'velocity', 'molecular'), required: always, limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-length', 'len', 'Heights and distances'), outUnit('unit-d', 'dia', 'Tip diameter'), outUnit('unit-radiation', 'flux', 'Radiation'), outUnit('unit-Q', 'power', 'Heat release'), outUnit('unit-V', 'vflow', 'Volume flows'), outUnit('unit-velocity', 'vel', 'Velocities'), outUnit('unit-steam', 'mflow', 'Steam rate')],
  outputs: outs([
    ['Q', 'Heat release', 'power'], ['Vq', 'Gas volume flow at the tip', 'vflow'], ['a', 'Speed of sound', 'vel'], ['Ma', 'Mach number at the tip'], ['d', 'Tip inside diameter', 'dia'], ['uj', 'Exit velocity', 'vel'],
    ['L', 'Flame length', 'len'], ['ur', 'Wind / exit velocity'], ['fx', 'Horizontal distortion ΣΔx/L'], ['fy', 'Vertical distortion ΣΔy/L'], ['Dx', 'Horizontal flame extent', 'len'], ['Dy', 'Vertical flame extent', 'len'],
    ['H', 'Stack height', 'len'], ['r1', 'Point 1: horizontal distance from the stack', 'len'], ['D1', 'Point 1: distance from the flame centre', 'len'], ['t1', 'Point 1: transmittance'], ['H1', 'Point 1: stack height needed', 'len'], ['Ka', 'Point 1: radiation incl. solar', 'flux'], ['g1', 'First point governs or not'],
    ['D2', 'Point 2: distance from the flame centre', 'len'], ['t2', 'Point 2: transmittance'], ['H2', 'Point 2: stack height needed', 'len'], ['Kb', 'Point 2: radiation incl. solar', 'flux'], ['g2', 'Second point governs or not'],
    ['sup', 'Support (API)'], ['guy', 'Guy-wire radius, typical', 'len'], ['Ws', 'Smokeless steam rate', 'mflow'], ['ratio', 'Steam per flare gas', 'kg/kg'], ['Qp', 'Purge gas flow at the tip', 'vflow'],
  ]),
  hide: (k, c, v) => (['Ws', 'ratio'].includes(k) && c.steam !== 'yes') || (['D2', 't2', 'H2', 'Kb', 'g1', 'g2'].includes(k) && v.r2 === undefined) || (k === 'H' && c.hmode === 'given'),
  run: (c, units, values) => {
    const r = runFlare({ st: c as unknown as FlareState, units: units as Record<FlCat, string>, values });
    return r;
  },
};
