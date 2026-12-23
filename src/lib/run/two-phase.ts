// Pressure Loss, two-phase: input checks, results and warnings, shared by the page (TwoPhaseCalc.astro) and the AI Connector.
import { bakerPoint, PATTERNS } from '../calc/baker.ts';
import { solve, type Result } from '../calc/twophase.ts';
import { DEFAULT_SETTINGS, pressureAbs, quantity, type Unit } from '../calc/units.ts';
import { AREA, fittingFields, LEN, lineOf, LONG, MOM, noFittings, pipeFields, readFittings, readPipe, ROUGH, ROUGH_HINT, units, VEL, type Line } from './pipe.ts';
import { always, builder, type ToolSpec } from './spec.ts';
import { fmt, plainText, sheet, type RunResult, type Values } from './types.ts';

const Q = (q: string) => quantity(q).units(DEFAULT_SETTINGS), DPL = Q('dpl').filter((u) => !/column/.test(u.label));
const LB = 0.45359237, FT = 0.3048;
/** Liquid and gas share a unit in each row (w, rho, mu; v, dpl, mom). */
export const TP_UNITS: Record<string, Unit[]> = {
  d: LEN, area: AREA, eps: ROUGH, w: Q('mflow'), rho: Q('density'), mu: Q('mu'), sig: units([['mN/m', 1e-3], ['dyn/cm', 1e-3], ['N/m', 1]]),
  la: LONG, dz: units([['m', 1], ['ft', FT]]), le: LONG, v: VEL, dpl: DPL, mom: MOM, G: units([['kg/(m²·s)', 1], ['lbm/(ft²·s)', LB / FT ** 2], ['lbm/(ft²·h)', LB / FT ** 2 / 3600]]),
  rhom: Q('density'), vm: VEL, mum: Q('mu'), momm: MOM, ve: VEL, grad: DPL, dp: units(pressureAbs(DEFAULT_SETTINGS).slice(0, 11)), rhotp: Q('density'),
};
export const TP_DEFAULT_UNITS: Record<string, string> = {
  d: 'mm', area: 'mm²', eps: 'mm', w: 'kg/h', rho: 'kg/m³', mu: 'cP', sig: 'mN/m', la: 'm', dz: 'm', le: 'm', v: 'm/s', dpl: 'bar/100 m', mom: 'Pa', G: 'kg/(m²·s)',
  rhom: 'kg/m³', vm: 'm/s', mum: 'cP', momm: 'Pa', ve: 'm/s', grad: 'bar/100 m', dp: 'bar', rhotp: 'kg/m³',
};
const CAT = { d: 'd', eps: 'eps', wl: 'w', wg: 'w', rhol: 'rho', rhog: 'rho', mul: 'mu', mug: 'mu', sig: 'sig', la: 'la' };
const REG: Record<string, string> = { laminar: 'Laminar', transition: 'Transition', turbulent: 'Turbulent' };
const NAME: Record<string, string> = Object.fromEntries(PATTERNS.map(([k, n]) => [k, n]));

export interface TpRunInput { line: Line; units: Record<string, string>; values: Values }
export interface TpRun extends RunResult {
  eps: number; nld: number; r?: Result; baker?: ReturnType<typeof bakerPoint>;
  /** the line falls: Friedel's down-flow form is shown */
  down: boolean;
  /** correlation row that is used */
  chosen?: string;
  /** why (HTML) */
  reason: string;
}

export function runTwoPhase({ line, units: us, values }: TpRunInput): TpRun {
  const s = sheet(TP_UNITS, us, CAT, values, true), { read, show } = s, pos = (x: number) => x > 0, any0 = (x: number) => x >= 0;
  const { d } = readPipe(s, line, 'd');
  show('area', Math.PI * d * d / 4, 'area');
  const eps = read('eps', any0), wl = read('wl', any0), wg = read('wg', any0), rhol = read('rhol', pos), rhog = read('rhog', pos), mul = read('mul', pos), mug = read('mug', pos);
  const sigma = read('sig', pos), la = read('la', any0), th = read('th', (x) => x >= -90 && x <= 90), c14 = read('c14', pos);
  const { nld, fitOk } = readFittings(s, values);
  if (rhog >= rhol) s.wrong('rhog');
  const ok = fitOk && [d, eps, wl, wg, rhol, rhog, mul, mug, sigma, la].every(Number.isFinite) && wl > 0 && wg > 0 && rhog < rhol;
  const r = ok ? solve({ d, eps, wl, wg, rhol, rhog, mul, mug, sigma, la, nLeD: nld, theta: Number.isFinite(th) ? th : 0, c14e: Number.isFinite(c14) ? c14 : 100 }) : undefined;

  show('le', r?.le ?? (fitOk && Number.isFinite(d) && Number.isFinite(la) ? la + d * nld : undefined), 'le');
  show('dz', Number.isFinite(la) && Number.isFinite(th) ? la * Math.sin(th * Math.PI / 180) : undefined, 'dz');
  for (const [k, ph] of [['l', r?.liq], ['g', r?.gas]] as const) {
    show(`v${k}`, ph?.v, 'v'); show(`re${k}`, ph?.re); s.say(`reg${k}`, ph && REG[ph.regime]);
    show(`f${k}`, ph?.f); show(`dpl${k}`, ph?.dpdz, 'dpl'); show(`mom${k}`, ph?.rhoV2, 'mom');
  }
  show('x', r?.x); show('G', r?.G, 'G'); show('rhom', r?.mix.rho, 'rhom'); show('vm', r?.mix.v, 'vm'); show('mum', r?.mix.mu, 'mum');
  show('rem', r?.mix.re); show('momm', r?.mix.rhoV2, 'momm'); show('mur', r?.mix.muRatio); show('ve', Number.isFinite(c14) ? r?.ve : undefined, 've');

  const down = Number.isFinite(th) && th < 0;
  for (const [k, phi, g] of [['friedel', r?.friedel.phi2, r?.friedel.dpdz], ['friedeld', r?.friedel.phi2Down, r?.friedel.dpdzDown], ['chisholm', r?.chisholm.phi2, r?.chisholm.dpdz], ['lm', r?.lm.phiL2, r?.lm.dpdz]] as const) {
    show(`phi_${k}`, phi); show(`g_${k}`, g, 'grad'); show(`dp_${k}`, g !== undefined && r ? g * r.le : undefined, 'dp');
  }
  show('dpf', r?.dpFric, 'dp'); show('void', r?.voidFraction); show('rhotp', r?.rhoTp, 'rhotp'); show('dps', r?.dpStatic, 'dp'); show('dpt', r?.dpTotal, 'dp');
  const b = r ? bakerPoint(wl, wg, rhol, rhog, mul, sigma, r.area) : undefined;
  show('lambda', b?.lambda); show('psi', b?.psi); show('bx', b?.x); show('by', b?.y);
  s.say('pattern', b && `${NAME[b.pattern]}${b.outside ? ' (outside the published chart: extrapolated)' : ''}`);
  const reason = r ? `Chosen: <b>${r.chosen === 'friedel' ? (down ? 'Friedel, down-flow' : 'Friedel') : r.chosen === 'chisholm' ? 'Chisholm–Baroczy' : 'Lockhart–Martinelli'}</b>, because ${r.reason.replace('μL/μG', '<i>μ</i><sub>L</sub>/<i>μ</i><sub>G</sub>')} (${fmt(r.mix.muRatio)}; <i>G</i> = ${fmt(r.G)} kg/(m²·s)).` : '';
  if (reason) s.outputs.corr = plainText(reason).replace(/^Chosen: |\.$/g, '');

  const warnings: string[] = [];
  if (r && (r.liq.regime === 'transition' || r.gas.regime === 'transition')) warnings.push('A phase flowing alone is in the transition range (2100 ≤ <i>Re</i> &lt; 4000): friction factors are uncertain.');
  if (r && r.chosen === 'friedel' && r.G > 2000) warnings.push('Mass flux above 2000 kg/(m²·s): outside the range Whalley recommended for Friedel.');
  if (r && Number.isFinite(c14) && r.mix.v > r.ve) warnings.push('Mixture velocity is above the API RP 14E erosional velocity.');
  if (r && r.x > 0.999) warnings.push('Almost all gas: a single-phase calculation is more appropriate.');
  if (r && r.x < 0.001) warnings.push('Almost all liquid: a single-phase calculation is more appropriate.');
  return { outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnings, notes: noFittings(values), eps, nld, r, baker: b, down, reason, chosen: r && (r.chosen === 'friedel' && down ? 'friedeld' : r.chosen) };
}

// ── inputs and results for links and the AI Connector ──
const { num, outUnit, outs } = builder(TP_UNITS, TP_DEFAULT_UNITS), need = { required: always, limits: 'above 0' };
const both = (k: string, label: string, u?: string): [string, string, string?][] => [[`${k}l`, `Liquid alone: ${label}`, u], [`${k}g`, `Gas alone: ${label}`, u]];
const corr = (k: string, label: string): [string, string, string?][] => [[`phi_${k}`, `${label}: multiplier φ²`], [`g_${k}`, `${label}: gradient`, 'grad'], [`dp_${k}`, `${label}: friction over the equivalent length`, 'dp']];
export const twoPhaseSpec: ToolSpec = {
  slug: 'pressure-loss-two-phase', lists: TP_UNITS, defaults: TP_DEFAULT_UNITS, main: ['dpt'],
  about: 'Frictional and static pressure drop of a gas-liquid flow in a pipe by the Friedel, Chisholm-Baroczy and Lockhart-Martinelli correlations (one chosen after Whalley), void fraction, and the flow pattern on the Baker map for horizontal flow. Expect 30 to 50 % uncertainty. Not included: pressure drop from acceleration, and phase change along the line.',
  words: 'gas liquid mixture friedel chisholm lockhart martinelli baker flow pattern regime slug annular stratified void fraction vapour flashing condensate',
  hint: `Give NPS and schedule, or the inside diameter d. The fitting inputs are numbers of pieces. ${ROUGH_HINT} C: 100 continuous service, 125 intermittent, 150 to 200 non-corrosive or inhibited.`,
  fields: [
    ...pipeFields(num('d', 'd', 'Inside diameter', 'd', { limits: 'above 0' })), num('eps', 'eps', 'Absolute roughness', 'eps', { default: '0.0457 mm', limits: '0 or more' }),
    num('WL', 'wl', 'Liquid mass flow', 'w', need), num('WG', 'wg', 'Gas mass flow', 'w', need), num('rhoL', 'rhol', 'Liquid density', 'rho', need), num('rhoG', 'rhog', 'Gas density', 'rho', { required: always, limits: 'above 0, below the liquid density' }),
    num('muL', 'mul', 'Liquid viscosity', 'mu', need), num('muG', 'mug', 'Gas viscosity', 'mu', need), num('sigma', 'sig', 'Surface tension', 'sig', need),
    num('L', 'la', 'Straight pipe length', 'la', { required: always, limits: '0 or more' }), num('theta', 'th', 'Inclination from horizontal, degrees, + up, - down', '', { default: '0', limits: '-90 to 90' }), ...fittingFields,
    num('C', 'c14', 'API RP 14E factor for the erosional velocity, √(lb/(ft·s²))', '', { default: '100', limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-dp', 'dp', 'Pressure drops'), outUnit('unit-dpl', 'grad', 'Pressure gradients', ['dpl']), outUnit('unit-velocity', 'v', 'Velocities', ['vm', 've']), outUnit('unit-density', 'rhom', 'Mixture densities', ['rhotp']), outUnit('unit-flux', 'G', 'Mass flux'), outUnit('unit-momentum', 'mom', 'Momentum fluxes', ['momm']), outUnit('unit-area', 'area', 'Flow area')],
  outputs: outs([
    ['dpt', 'Total pressure drop', 'dp'], ['dpf', 'Frictional pressure drop', 'dp'], ['dps', 'Static head', 'dp'], ['corr', 'Correlation used'], ['pattern', 'Flow pattern (Baker map, horizontal flow)'],
    ['d', 'Inside diameter', 'd'], ['area', 'Flow area', 'area'], ['dz', 'Elevation change', 'dz'], ['le', 'Equivalent length', 'le'],
    ...both('v', 'superficial velocity', 'v'), ...both('re', 'Reynolds number'), ...both('reg', 'flow regime'), ...both('f', 'friction factor (Churchill)'), ...both('dpl', 'pressure drop per length', 'dpl'), ...both('mom', 'momentum flux', 'mom'),
    ['x', 'Gas mass fraction'], ['G', 'Mass flux', 'G'], ['rhom', 'Mixture density, no slip', 'rhom'], ['vm', 'Mixture velocity', 'vm'], ['mum', 'Mixture viscosity (McAdams)', 'mum'], ['rem', 'Mixture Reynolds number'], ['momm', 'Mixture momentum flux', 'momm'], ['mur', 'Viscosity ratio liquid/gas'], ['ve', 'Erosional velocity (API RP 14E)', 've'],
    ...corr('friedel', 'Friedel'), ...corr('friedeld', 'Friedel, down-flow'), ...corr('chisholm', 'Chisholm-Baroczy'), ...corr('lm', 'Lockhart-Martinelli'),
    ['void', 'Void fraction (Rouhani-Axelsson)'], ['rhotp', 'Two-phase density', 'rhotp'], ['lambda', 'Baker gas parameter λ'], ['psi', 'Baker liquid parameter ψ'], ['bx', 'Baker map abscissa'], ['by', 'Baker map ordinate', 'lbm/(ft²·s)'],
  ]),
  run: (c, units, values) => {
    const r = runTwoPhase({ line: lineOf(c), units, values });
    if (!r.down) for (const k of ['phi', 'g', 'dp']) delete r.outputs[`${k}_friedeld`];   // hidden on the page as well
    return r;
  },
};
