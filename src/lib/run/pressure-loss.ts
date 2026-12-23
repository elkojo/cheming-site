// Pressure Loss, single-phase and non-circular: input checks, results and warnings, shared by the page
// (PressureLoss1PCalc.astro) and the AI Connector. Each input and each result row has its own unit.
import { section, SHAPES, type Shape } from '../calc/noncircular.ts';
import { solve, type Gas } from '../calc/pressure1p.ts';
import { SIZES } from '../calc/pipes.ts';
import { DEFAULT_SETTINGS, findUnit, fromSI, pressureAbs, quantity, type Unit } from '../calc/units.ts';
import { AREA, fittingFields, LEN, lineOf, LONG, MOM, noFittings, pipeFields, readFittings, readPipe, ROUGH, ROUGH_HINT, units, VEL, type Line } from './pipe.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

const Q = (q: string) => quantity(q).units(DEFAULT_SETTINGS), VFLOW = Q('vflow');
/** pressure units of the result; columns are of the fluid itself */
const dpUnits = (rho: number) => units(pressureAbs({ ...DEFAULT_SETTINGS, rhoCol: Number.isFinite(rho) ? rho : 1000 }));
export const LOSS_UNITS: Record<string, Unit[]> = {
  d: LEN, od: LEN, wall: LEN, area: AREA, aod: AREA, eps: ROUGH,
  sa: AREA, sp: LEN, rw: LEN, rh: LEN, ao: LEN, ai: LEN, ts: LEN, ea: LEN, eb: LEN, per: LEN, dh: LEN,
  w: Q('mflow'), rho: Q('density'), t: Q('temp'), p: Q('pressure').filter((u) => !/column/.test(u.label)), rhog: Q('density'), mu: Q('mu'),
  la: LONG, le: LONG, q: VFLOW, qstd: VFLOW.filter((u) => !u.label.startsWith('bpd')).map((u) => ({ label: `Std ${u.label}`, f: u.f })),
  v: VEL, dp: dpUnits(1000), dpl: Q('dpl'), ratio: units([['%', 0.01]]), c: VEL, mom: MOM, ve: VEL,
};
export const LOSS_DEFAULT_UNITS: Record<string, string> = {
  d: 'mm', od: 'mm', wall: 'mm', area: 'mm²', aod: 'mm²', eps: 'mm', sa: 'mm²', sp: 'mm', rw: 'mm', rh: 'mm', ao: 'mm', ai: 'mm', ts: 'mm', ea: 'mm', eb: 'mm', per: 'mm', dh: 'mm',
  w: 'kg/s', rho: 'kg/m³', t: '°C (Celsius)', p: 'bar (A)', rhog: 'kg/m³', mu: 'cP', la: 'm', le: 'm', q: 'm³/min', qstd: 'Std m³/min', v: 'm/s', dp: 'bar', dpl: 'bar/100 m', ratio: '%', c: 'm/s', mom: 'Pa', ve: 'm/s',
};
const CAT = Object.fromEntries(Object.keys(LOSS_UNITS).map((k) => [k, k]));
const REGIME: Record<string, string> = { laminar: 'Laminar', transitional: 'Transitional', turbulent: 'Turbulent' };

/** `line` = round pipe, `shape` = channel. */
export interface LossRunInput { section: { line: Line } | { shape: Shape }; phase: 'liquid' | 'gas'; units: Record<string, string>; values: Values }
export interface LossRun extends RunResult { eps: number; nld: number; laminar: boolean }

export function runLoss({ section: sec, phase, units: us, values }: LossRunInput): LossRun {
  const s = sheet(LOSS_UNITS, us, CAT, values, true), { read, show } = s, pos = (x: number) => x > 0, any0 = (x: number) => x >= 0;
  let d: number, area: number | undefined, fRe = 64;
  if ('shape' in sec) {
    let c: ReturnType<typeof section>;
    switch (sec.shape) {
      case 'rect': c = section('rect', read('rw', any0), read('rh', any0)); break;
      case 'annulus': {
        const o = read('ao', any0), i = read('ai', any0);
        c = section('annulus', o, i);
        if (Number.isFinite(o) && Number.isFinite(i) && !c && o > 0) s.wrong('ai');
        break;
      }
      case 'triangle': c = section('triangle', read('ts', any0)); break;
      case 'ellipse': c = section('ellipse', read('ea', any0), read('eb', any0)); break;
      default: c = section('any', read('sa', pos), read('sp', pos), read('sf', pos));
    }
    show('area', c?.area, 'area'); show('per', c?.perimeter, 'per'); show('dh', c?.dh, 'dh'); show('fre', c?.fRe);
    d = c ? c.dh : NaN; area = c?.area; fRe = c?.fRe ?? 64;
  } else {
    const r = readPipe(s, sec.line, 'd'), p = r.p;
    d = r.d;
    s.outputs.dn = p ? `DN ${SIZES.find((x) => x.nps === p.nps)!.dn}` : '';
    show('od', p && p.od * 0.0254, 'od'); show('wall', p && p.wall * 0.0254, 'wall'); show('aod', p && Math.PI * (p.od * 0.0254) ** 2 / 4, 'aod');
    show('area', Math.PI * d * d / 4, 'area');
  }

  const eps = read('eps', any0);
  show('rr', eps / d);
  const gas = phase === 'gas', w = read('w', pos), mu = read('mu', pos);
  let rho: number, g: Gas | undefined;
  if (gas) {
    g = { mw: read('mw', pos), z: read('z', pos), t: read('t', pos), p: read('p', pos), k: read('k', (x) => x > 1) };
    rho = g.p * g.mw / 1000 / (g.z * 8.314462618 * g.t);
  } else rho = read('rho', pos);
  show('rhog', rho, 'rhog');

  const { nld, fitOk } = readFittings(s, values);
  show('nld', fitOk ? nld : undefined);
  const la = read('la', any0), c14 = read('c14', pos);
  const ok = fitOk && [d, eps, w, mu, rho, la].every(Number.isFinite) && (!g || Object.values(g).every(Number.isFinite));
  const r = ok ? solve({ d, area, fRe, eps, w, mu, rho: gas ? undefined : rho, gas: g, la, nLeD: nld, c14e: Number.isFinite(c14) ? c14 : 100 }) : undefined;
  show('le', r?.le ?? (fitOk && Number.isFinite(d) && Number.isFinite(la) ? la + d * nld : undefined), 'le');
  show('q', r?.q, 'q'); show('qstd', r?.gas?.qStd, 'qstd'); show('v', r?.v, 'v'); show('re', r?.re);
  s.say('regime', r && REGIME[r.regime]);
  show('f', r?.f); show('dp', r?.dp, 'dp'); if (r && Number.isFinite(r.dp)) s.outputs.dp = fromSI(findUnit(dpUnits(rho), us.dp), r.dp);
  show('dpl', r?.dpPer100 !== undefined ? r.dp / r.le : undefined, 'dpl');
  show('ratio', r?.gas?.dpRatio, 'ratio'); show('c', r?.gas?.c, 'c'); show('mach', r?.gas?.mach);
  show('mom', r?.rhoV2, 'mom'); show('ve', Number.isFinite(c14) ? r?.ve : undefined, 've');

  const warnings: string[] = [];
  if (r?.regime === 'transitional') warnings.push('Transitional flow (2000 < <i>Re</i> < 4000): the friction factor is uncertain; the turbulent (Colebrook) value is shown, which is the higher, conservative one.');
  if (r?.gas && r.gas.dpRatio > 0.1) warnings.push(`Pressure drop is ${fmt(r.gas.dpRatio * 100)} % of the pressure: the constant-density method is no longer accurate (above 10 %). Split the line into shorter sections, or use a compressible-flow method.`);
  if (r?.gas && r.gas.mach > 0.3) warnings.push(`Mach ${fmt(r.gas.mach)}: compressibility effects are significant above Mach 0.3; the flow chokes at Mach 1.`);
  if (r && Number.isFinite(c14) && r.v > r.ve) warnings.push('Velocity is above the API RP 14E erosional velocity.');
  return { outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnings, notes: noFittings(values), eps, nld, laminar: r?.regime === 'laminar' };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, outUnit, outs } = builder(LOSS_UNITS, LOSS_DEFAULT_UNITS);
const liq = is('phase', 'liquid'), gasOnly = is('phase', 'gas'), need = { required: always, limits: 'above 0' };
const flow = [
  pick('fluid', 'phase', 'Fluid', [['liquid', 'Liquid'], ['gas', 'Gas or vapour']], 'liquid', { required: always }),
  num('W', 'w', 'Mass flow', 'w', need), num('rho', 'rho', 'Density of the liquid', 'rho', { ...need, when: liq, unused: 'for a gas the tool calculates the density from p, T, M and Z' }),
  num('M', 'mw', 'Molar mass of the gas', 'kg/kmol|g/mol', { ...need, when: gasOnly }), num('Z', 'z', 'Compressibility factor', '', { ...need, when: gasOnly }), num('T', 't', 'Temperature', 't', { required: always, limits: 'above absolute zero', when: gasOnly }),
  num('p', 'p', 'Pressure', 'p', { required: always, limits: 'above 0 absolute', when: gasOnly }), num('k', 'k', 'Heat capacity ratio cp/cv', '', { required: always, limits: 'above 1', when: gasOnly }),
  num('mu', 'mu', 'Viscosity', 'mu', need), num('L', 'la', 'Straight length', 'la', { required: always, limits: '0 or more' }), ...fittingFields,
  num('C', 'c14', 'API RP 14E factor for the erosional velocity, √(lb/(ft·s²))', '', { default: '100', limits: 'above 0' }),
];
const eps = num('eps', 'eps', 'Absolute roughness', 'eps', { default: '0.0457 mm', limits: '0 or more' });
const outUnits = [outUnit('unit-dp', 'dp', 'Pressure drop'), outUnit('unit-dpl', 'dpl', 'Pressure drop per length'), outUnit('unit-velocity', 'v', 'Velocities', ['c', 've']), outUnit('unit-Q', 'q', 'Volume flow'), outUnit('unit-Qstd', 'qstd', 'Standard volume flow, 101.325 kPa and 20 °C'), outUnit('unit-area', 'area', 'Areas', ['aod']), outUnit('unit-momentum', 'mom', 'Momentum flux')];
const results: [string, string, string?][] = [
  ['rr', 'Relative roughness'], ['rhog', 'Density', 'rhog'], ['nld', 'Fittings, sum of n·Le/D'], ['le', 'Equivalent length', 'le'],
  ['q', 'Volume flow', 'q'], ['qstd', 'Standard volume flow', 'qstd'], ['v', 'Velocity', 'v'], ['re', 'Reynolds number'], ['regime', 'Flow regime'], ['f', 'Friction factor (Darcy)'],
  ['dp', 'Pressure drop', 'dp'], ['dpl', 'Pressure drop per length', 'dpl'], ['ratio', 'Pressure drop / pressure', 'ratio'], ['c', 'Speed of sound', 'c'], ['mach', 'Mach number'], ['mom', 'Momentum flux', 'mom'], ['ve', 'Erosional velocity (API RP 14E)', 've'],
];
const base = { lists: LOSS_UNITS, defaults: LOSS_DEFAULT_UNITS, fixedAtm: true, main: ['dp'], outUnits, hide: (k: string, c: Record<string, string>) => k === 'rhog' && c.phase === 'liquid' };
export const lossSpec: ToolSpec = {
  ...base, slug: 'pressure-loss-single-phase',
  about: 'Frictional pressure drop of a liquid or a gas in a straight round pipe with fittings (Darcy-Weisbach, Colebrook), with velocity, Reynolds number, Mach number and the API RP 14E erosional velocity. Friction only: no static head and no change of velocity. A gas is taken with constant density, fine while the drop stays below about 10 % of the pressure.',
  words: 'friction pipe line piping darcy weisbach colebrook reynolds velocity fittings elbow valve equivalent length liquid gas steam water',
  hint: `Give NPS and schedule, or the inside diameter d. For a gas give M, Z, T, p and k, not rho. The fitting inputs are numbers of pieces. ${ROUGH_HINT} C: 100 continuous service, 125 intermittent, 150 to 200 non-corrosive or inhibited.`,
  fields: [...pipeFields(num('d', 'd', 'Inside diameter', 'd', { limits: 'above 0' })), eps, ...flow],
  outputs: outs([['d', 'Inside diameter', 'd'], ['dn', 'Pipe'], ['od', 'Outside diameter', 'od'], ['wall', 'Wall thickness', 'wall'], ['area', 'Flow area', 'area'], ['aod', 'Area over the outside diameter', 'aod'], ...results]),
  run: (c, units, values) => runLoss({ section: { line: lineOf(c) }, phase: c.phase as 'gas', units, values }),
};
const side = (name: string, key: string, shape: string, label: string, group: string) => num(name, key, label, group, { ...need, when: is('shape', shape) });
export const channelSpec: ToolSpec = {
  ...base, slug: 'pressure-loss-non-circular-piping',
  about: 'Frictional pressure drop of a liquid or a gas in a straight channel of any cross-section with fittings, on the hydraulic diameter 4·A/P, with the laminar friction constant of the shape. Friction only: no static head and no change of velocity. A gas is taken with constant density, fine while the drop stays below about 10 % of the pressure.',
  words: 'friction duct channel rectangular annulus annular triangle ellipse hydraulic diameter wetted perimeter darcy colebrook reynolds velocity',
  hint: `For a gas give M, Z, T, p and k, not rho. The fitting inputs are numbers of pieces (measured on round pipe, here only an estimate). ${ROUGH_HINT}`,
  fields: [
    pick('shape', 'shape', 'Cross-section', SHAPES, 'any', { required: always }),
    side('area', 'sa', 'any', 'Flow area', 'sa'), side('perimeter', 'sp', 'any', 'Wetted perimeter', 'sp'), num('fRe', 'sf', 'Laminar friction constant f·Re of the shape', '', { when: is('shape', 'any'), default: '64', limits: 'above 0' }),
    side('width', 'rw', 'rect', 'Width', 'rw'), side('height', 'rh', 'rect', 'Height', 'rh'), side('Do', 'ao', 'annulus', 'Outer diameter', 'ao'), side('Di', 'ai', 'annulus', 'Inner diameter', 'ai'),
    side('side', 'ts', 'triangle', 'Side', 'ts'), side('major', 'ea', 'ellipse', 'Major axis', 'ea'), side('minor', 'eb', 'ellipse', 'Minor axis', 'eb'), eps, ...flow,
  ],
  outUnits: [...outUnits, outUnit('unit-length', 'dh', 'Hydraulic diameter and perimeter', ['per'])],
  outputs: outs([['area', 'Flow area', 'area'], ['per', 'Wetted perimeter', 'per'], ['dh', 'Hydraulic diameter', 'dh'], ['fre', 'Laminar friction constant f·Re'], ...results]),
  run: (c, units, values) => runLoss({ section: { shape: c.shape as Shape }, phase: c.phase as 'gas', units, values }),
};
