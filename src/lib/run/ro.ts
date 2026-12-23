// Restriction Orifice: input checks, results and warnings, shared by the page (ROCalc.astro) and the AI Connector.
import { gasCv, kvFromCv, liquidCv } from '../calc/cv.ts';
import { cdRounded, cdThickness, gasDensity, limits, rate, size, type Input, type Result } from '../calc/ro.ts';
import { DEFAULT_SETTINGS, fromSI, quantity, type Unit } from '../calc/units.ts';
import { lineOf, pipeFields, readPipe, units, VEL, type Line } from './pipe.ts';
import { always, builder, is, type Given, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

const Q = (q: string) => quantity(q).units(DEFAULT_SETTINGS), P = Q('pressure').filter((u) => !/column/.test(u.label)), VF = Q('vflow');
const LEN = units([['mm', 1e-3], ['m', 1], ['in', 0.0254]]), DP = units([['bar', 1e5], ['kPa', 1e3], ['psi', 6894.757293168], ['kg/cm²', 98066.5]]);
/** Each input and each result row has its own unit. */
export const RO_UNITS: Record<string, Unit[]> = {
  w: Q('mflow'), d: LEN, D: LEN, p1: P, p2: P, t: Q('temp'), rho: Q('density'), pv: P, mu: Q('mu'), pc: P, rhog: Q('density'), dp: DP, dpt: DP, pvc: P,
  q: VF, v1: VF, v2: VF, vs: VF.map((u) => ({ label: `Std ${u.label}`, f: u.f })), u1: VEL, u2: VEL,
};
export const RO_DEFAULT_UNITS: Record<string, string> = {
  w: 'kg/h', d: 'mm', D: 'mm', p1: 'bar (A)', p2: 'bar (A)', t: '°C (Celsius)', rho: 'kg/m³', pv: 'bar (A)', mu: 'cP', pc: 'bar (A)', rhog: 'kg/m³', dp: 'bar', dpt: 'bar', pvc: 'bar (A)',
  q: 'm³/h', v1: 'm³/h', v2: 'm³/h', vs: 'Std m³/h', u1: 'm/s', u2: 'm/s',
};
const CAT = Object.fromEntries(Object.keys(RO_UNITS).map((k) => [k, k]));
const REG: Record<string, string> = { unchoked: 'Unchoked (ISO 5167)', critical: 'Critical (choked) gas flow', 'choked-liquid': 'Choked liquid flow (cavitating)' };

/** size = bore for a flow, rate = flow for a bore */
export interface RoRunInput { mode: 'size' | 'rate'; phase: 'gas' | 'liquid'; line: Line; units: Record<string, string>; values: Values }

export function runRo({ mode, phase, line, units: us, values }: RoRunInput): RunResult {
  const s = sheet(RO_UNITS, us, CAT, values, true), { read, show } = s, pos = (x: number) => x > 0;
  const { d: D } = readPipe(s, line, 'D');
  const p1 = read('p1', pos), p2 = read('p2', pos), pOk = Number.isFinite(p1) && Number.isFinite(p2) && p2 < p1;
  if (Number.isFinite(p1) && Number.isFinite(p2) && !pOk) s.wrong('p2');
  show('dp', pOk ? p1 - p2 : undefined, 'dp'); show('r', pOk ? p2 / p1 : undefined);
  const mu = read('mu', pos);
  let x: Input | undefined;
  if (phase === 'gas') {
    const g = { mw: read('mw', pos), z: read('z', pos), t: read('t', pos), k: read('k', (n) => n > 1 && n < 2) }, ok = Object.values(g).every(Number.isFinite);
    show('rhog', ok && Number.isFinite(p1) ? gasDensity(p1, g) : undefined, 'rhog');
    if (ok && pOk && Number.isFinite(D) && Number.isFinite(mu)) x = { D, p1, p2, mu, gas: g };
  } else {
    const rho = read('rho', pos), pv = read('pv', (n) => n >= 0);
    if (Number.isFinite(rho) && Number.isFinite(pv) && pOk && Number.isFinite(D) && Number.isFinite(mu)) x = { D, p1, p2, mu, rho, pv };
  }
  const given = mode === 'size' ? 'w' : 'd', calc = mode === 'size' ? 'd' : 'w', gv = read(given, pos);
  let r: Result | undefined, fail = '';
  if (x && Number.isFinite(gv)) {
    if (mode === 'size') { r = size(x, gv); if (!r) fail = 'No bore can pass this flow at these pressures in this pipe (larger line, or higher pressure drop).'; }
    else if (gv >= D) s.wrong('d');
    else r = rate(x, gv);
  }
  s.filled[calc] = r ? fromSI(s.unit(calc), mode === 'size' ? r.d : r.w) : s.bad || fail ? NaN : undefined;

  show('beta', r?.beta); s.say('reg', r && REG[r.regime]); show('c', r?.c); show('eps', r?.eps); show('rc', r?.rc); show('red', r?.reD); show('reo', r?.red);
  const v1 = r && r.w / r.rho1, g = x?.gas;
  show('q', v1, 'q'); show('v1', v1, 'v1'); show('v2', v1 !== undefined ? v1 * p1 / p2 : undefined, 'v2');
  show('vs', r && g ? r.w / (g.mw / 1000) * 8.314462618 * 293.15 / 101325 : undefined, 'vs');
  show('dpt', r?.dpTap, 'dpt'); show('lr', r?.ratio); show('pvc', r?.pVc, 'pvc');
  const A = Math.PI * D * D / 4, u1 = r ? r.w / (r.rho1 * A) : undefined, u2 = u1 !== undefined ? (g ? u1 * p1 / p2 : u1) : undefined;
  const ma = u2 !== undefined && g ? u2 / Math.sqrt(g.k * 8314.462618 * g.t * g.z / g.mw) : undefined;
  show('u1', u1, 'u1'); show('u2', u2, 'u2'); show('ma', ma);

  // side notes
  const t = read('pt', (n) => n >= 0), er = read('er', (n) => n >= 0), dmm = r ? r.d * 1000 : NaN;
  show('td', t / dmm); show('cdt', Number.isFinite(t / dmm) ? cdThickness(t / dmm) : undefined); show('cdr', Number.isFinite(er / dmm) ? cdRounded(er / dmm) : undefined);
  const fl = read('fl', (n) => n > 0 && n <= 1), xt = read('xt', (n) => n > 0 && n <= 1), pc = read('pc', pos);
  let cv: number | undefined;
  if (r && x) {
    const w = r.w * 3600;
    if (g && Number.isFinite(xt)) cv = gasCv({ w, p1: p1 / 1e5, p2: p2 / 1e5, mw: g.mw, t: g.t, z: g.z, k: g.k }, xt).cv;
    if (!g && Number.isFinite(fl) && Number.isFinite(pc)) cv = liquidCv({ w, p1: p1 / 1e5, p2: p2 / 1e5, rho: x.rho!, pv: x.pv! / 1e5, pc: pc / 1e5 }, fl).cv;
  }
  show('cv', cv); show('kv', cv !== undefined ? kvFromCv(cv) : undefined);

  const warnings: string[] = [];
  if (fail) warnings.push(fail);
  if (r) {
    const lim = limits(r, D);
    if (lim.length) warnings.push(`Outside ISO 5167-2 limits of use: ${lim.join('; ')}. Usual for restriction orifices; treat the result as an estimate.`);
    if (r.beta > 0.75) warnings.push('β above 0.75: consider a smaller line at the orifice, or a multi-hole / multi-stage orifice.');
    if (r.d < 0.003) warnings.push('Bore under 3 mm: small holes block easily (rust, scale); consider several orifices in series.');
    if (!g && x?.pv !== undefined && r.pVc < x.pv && r.regime !== 'choked-liquid') warnings.push('Pressure at the vena contracta is below the vapour pressure: cavitation.');
    if (!g && x?.pv !== undefined && p2 < x.pv) warnings.push('Downstream pressure below the vapour pressure: the liquid flashes; check the downstream line as two-phase.');
    if (ma !== undefined && ma > 0.7) warnings.push(`Downstream Mach ${fmt(ma)}: the downstream pipe may limit the flow, and noise is likely; consider a larger outlet line.`);
    if (r.regime === 'critical') warnings.push('Critical flow: noise and vibration are likely at large pressure ratios; a multi-stage orifice spreads the drop.');
  }
  return { outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnings };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(RO_UNITS, RO_DEFAULT_UNITS);
const gas = is('phase', 'gas'), liq = is('phase', 'liquid'), need = { required: always, limits: 'above 0' };
export const roSpec: ToolSpec = {
  slug: 'ro', lists: RO_UNITS, defaults: RO_DEFAULT_UNITS, fixedAtm: true, main: ['beta'],
  about: 'Square-edged restriction orifice for vapour, gas or liquid: the bore for a given flow, or the flow through a given bore, unchoked (ISO 5167-2) or choked, with vena contracta, recovery and downstream velocity. Single-phase inlet only, one plate with one hole.',
  words: 'restriction orifice plate bore hole flow limiting critical choked sizing iso 5167 pressure let-down',
  hint: 'Give the mass flow W to get the bore, or the bore d to get the flow. P2 is the recovered downstream pressure. For a gas give M, Z, T1 and k; for a liquid rho and Pv. For the Cv of a valve for the same service also give xT (gas) or FL and Pc (liquid).',
  fields: [
    inferred('mode', (g) => (g.has('d') && !g.has('w') ? 'rate' : 'size')), pick('fluid', 'phase', 'Fluid', [['gas', 'Vapour or gas'], ['liquid', 'Liquid']], 'gas', { required: always }),
    num('W', 'w', 'Mass flow (gives the bore)', 'w', { when: is('mode', 'size'), required: (_, g: Given) => !g.has('d'), limits: 'above 0' }), num('d', 'd', 'Orifice bore diameter (gives the flow)', 'd', { when: is('mode', 'rate'), unused: 'give either W or d', limits: 'above 0, below the pipe diameter' }),
    ...pipeFields(num('D-in', 'D', 'Pipe inside diameter', 'D', { limits: 'above 0' })),
    num('P1', 'p1', 'Upstream pressure', 'p1', { required: always, limits: 'above 0 absolute' }), num('P2', 'p2', 'Downstream pressure, recovered', 'p2', { required: always, limits: 'above 0 absolute, below the upstream pressure' }),
    num('M', 'mw', 'Molar mass', 'kg/kmol|g/mol', { ...need, when: gas }), num('Z', 'z', 'Compressibility factor', '', { ...need, when: gas }), num('T1', 't', 'Upstream temperature', 't', { required: always, when: gas, limits: 'above absolute zero' }),
    num('k', 'k', 'Isentropic exponent, about cp/cv', '', { required: always, when: gas, limits: 'between 1 and 2' }),
    num('rho', 'rho', 'Liquid density', 'rho', { ...need, when: liq }), num('Pv', 'pv', 'Vapour pressure', 'pv', { required: always, when: liq, limits: '0 or more absolute' }), num('mu', 'mu', 'Viscosity', 'mu', need),
    num('thickness', 'pt', 'Plate thickness, for the side note on Cd', 'mm', { limits: '0 or more' }), num('edge-radius', 'er', 'Entry-edge radius, for the side note on Cd', 'mm', { limits: '0 or more' }),
    num('FL', 'fl', 'Valve pressure recovery factor, for the equivalent valve Cv', '', { when: liq, limits: 'above 0, up to 1' }), num('xT', 'xt', 'Valve pressure drop ratio factor, for the equivalent valve Cv', '', { when: gas, limits: 'above 0, up to 1' }), num('Pc', 'pc', 'Critical pressure, for the equivalent valve Cv', 'pc', { when: liq, limits: 'above 0 absolute' }),
  ],
  outUnits: [outUnit('unit-d', 'd', 'Bore'), outUnit('unit-W', 'w', 'Mass flow'), outUnit('unit-dp', 'dp', 'Pressure differences', ['dpt']), outUnit('unit-Q', 'v1', 'Volume flows', ['q', 'v2']), outUnit('unit-Qstd', 'vs', 'Standard volume flow, 101.325 kPa and 20 °C'), outUnit('unit-velocity', 'u1', 'Velocities', ['u2']), outUnit('unit-density', 'rhog', 'Gas density'), outUnit('unit-pvc', 'pvc', 'Pressure at the downstream tap')],
  outputs: outs([
    ['d', 'Orifice bore diameter', 'd'], ['w', 'Mass flow', 'w'], ['D', 'Pipe inside diameter', 'D'], ['dp', 'Permanent pressure loss', 'dp'], ['r', 'Pressure ratio P2/P1'], ['rhog', 'Density upstream', 'rhog'],
    ['beta', 'Diameter ratio β'], ['reg', 'Flow'], ['c', 'Discharge coefficient'], ['eps', 'Expansibility factor'], ['rc', 'Critical pressure ratio'], ['red', 'Pipe Reynolds number'], ['reo', 'Orifice Reynolds number'],
    ['q', 'Volume flow', 'q'], ['v1', 'Volume flow, upstream', 'v1'], ['v2', 'Volume flow, downstream', 'v2'], ['vs', 'Standard volume flow', 'vs'],
    ['dpt', 'Differential at the flange taps', 'dpt'], ['lr', 'Permanent loss / tap differential'], ['pvc', 'Pressure at the downstream tap', 'pvc'], ['u1', 'Pipe velocity, upstream', 'u1'], ['u2', 'Pipe velocity, downstream', 'u2'], ['ma', 'Mach number, downstream'],
    ['td', 'Plate thickness / bore'], ['cdt', 'Side note, Cd for choked gas with a thick plate'], ['cdr', 'Side note, Cd with a rounded entry edge'], ['cv', 'Required valve Cv for the same service'], ['kv', 'Kv for the same service', 'm³/h'],
  ]),
  hide: (k, c) => (c.phase === 'gas' ? ['q'] : ['v1', 'v2', 'vs', 'eps', 'rc', 'ma', 'rhog']).includes(k),
  run: (c, units, values) => runRo({ mode: c.mode as 'size', phase: c.phase as 'gas', line: lineOf(c), units, values }),
};
