// PSV: input checks, results and warnings of all relief cases, shared by the page (PsvCalc.astro) and the AI Connector (one case).
import { kcDefault, kdDefault, PATM, presetAccum, ratedFlow, reactionForce, relievingP, SCENARIOS, sizeCase, type CaseOut, type Device, type OmegaMode, type Phase, type Valve } from '../calc/psv.ts';
import { PSV_DEFAULT_UNITS, PSV_UNITS, shortUnit, type PsvCat } from '../calc/psv-units.ts';
import { API526, IN2, pickOrifice } from '../calc/psvl.ts';
import type { Mat526 } from '../calc/psvl-api526.ts';
import { saturated } from '../calc/steam.ts';
import { fromSI, toSI } from '../calc/units.ts';
import { always, builder, is, type Choices, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';
import { BODY_OUTS, MATERIALS, valve526, VALVES, type Body526 } from './valve526.ts';

export const PSV_CAT: Record<string, PsvCat> = { W: 'mflow', Pb: 'p', T: 'temp', rho: 'dens', mu: 'mu', v9: 'svol' };
const DESIGN_CAT: Record<string, PsvCat> = { Ps: 'p', MAWP: 'p', dout: 'len' };
export const PHASES: [Phase, string][] = [['vapour', 'Vapour / gas'], ['liquid', 'Liquid'], ['steam', 'Steam'], ['twophase', 'Two-phase']];
export const OMEGAS: [OmegaMode, string][] = [['v9', 'v₉ (flashing)'], ['frozen', 'Non-flashing'], ['typed', 'Typed ω']];
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** acc, Kd, Kb, Kw in `values` only when typed; otherwise the tool's own value is used */
export interface PsvCase { name: string; scen: string; phase: Phase; omm: OmegaMode; values: Values }
export interface PsvRunInput { device: Device; valve: Valve; cert: boolean; mat: Mat526; units: Record<PsvCat, string>; /** Ps, MAWP (empty = Ps), n, Kc, dout */ design: Values; cases: PsvCase[] }
export interface PsvCaseRun { o?: CaseOut; outputs: RunResult['outputs']; invalid: Record<string, boolean>; /** values the tool uses when nothing is typed */ soft: Record<string, number | undefined> }
export interface PsvRun extends RunResult { cases: PsvCaseRun[]; Ps: number; /** operating valves */ n: number; /** governing case, -1 = none */ gov: number; orif?: { i: number; n: number }; /** area of the orifice, m² */ Aorif: number; body?: Body526 }

export function runPsv({ device, valve: valveIn, cert, mat, units, design, cases }: PsvRunInput): PsvRun {
  const s = sheet(PSV_UNITS, units, DESIGN_CAT, design), { read, warn } = s, unit = s.unit, name = (i: number) => `Case ${i + 1} (${esc(cases[i].name)})`;
  const Ps = read('Ps', (x) => x > PATM), MAWPin = read('MAWP', (x) => x > PATM), MAWP = design.MAWP === undefined ? Ps : MAWPin;
  const whole = (x: number) => Number.isInteger(x) && x >= 1, n = whole(design.n ?? NaN) ? design.n! : 1; read('n', whole);
  const Kc = device === 'combo' ? read('Kc', (x) => x > 0 && x <= 1) : 1, dout = read('dout', (x) => x > 0);
  if (Ps > MAWP * (1 + 1e-12)) warn('1', 'Set pressure above the MAWP: allowed only for supplementary valves in fire cases (up to 105 % of MAWP, API 520 Part I); check the accumulation of each case.');
  if (Ps > PATM && Ps - PATM < 3.45e5 && valveIn === 'bellows' && device !== 'disk') warn('1', 'Set pressure below 3.45 bar g (50 psig): API\'s K<sub>b</sub> curves do not apply; take K<sub>b</sub> from the manufacturer.');
  const valve: Valve = device === 'disk' ? 'conventional' : valveIn;

  const si = (c: PsvCase, k: string) => { const x = c.values[k] ?? NaN; return Number.isFinite(x) && PSV_CAT[k] ? toSI(unit(PSV_CAT[k]), x) : x; };
  const P1s: number[] = [], outs = cases.map((c, i) => {
    const v = (k: string) => si(c, k), acc = c.values.acc ?? presetAccum(c.scen, n), P1 = Number.isFinite(MAWP) && acc >= 0 ? relievingP(MAWP, acc) : NaN, T = v('T');
    P1s.push(P1);
    let Tsat: number | undefined;
    if (c.phase === 'steam' && P1 > PATM) { try { Tsat = saturated('p', P1).T; } catch { warn('2', `${name(i)}: relieving pressure above the critical pressure of water.`); } }
    if (c.phase === 'steam' && Number.isFinite(T) && Tsat !== undefined && T < Tsat - 0.5) warn('2', `${name(i)}: temperature below saturation at P<sub>1</sub> (${fmt(fromSI(unit('temp'), Tsat))} ${shortUnit(units.temp)}): treated as saturated steam.`);
    const o = Number.isFinite(Ps) ? sizeCase({ device, valve, certified: cert, n, Pset: Ps, Kc: Number.isFinite(Kc) ? Kc : undefined },
      { phase: c.phase, W: v('W'), P1, Pb: v('Pb'), T, M: v('M'), Z: v('Z'), k: v('k'), rho: v('rho'), mu: v('mu'), x: v('x') / 100, omegaMode: c.omm, v9: v('v9'), omega: v('om'), Kd: v('Kd'), Kb: v('Kb'), Kw: v('Kw'), Tsat }) : undefined;
    o?.warn.forEach((m) => warn('2', `${name(i)}: ${m}`));
    if (o?.ok && valve === 'conventional' && device !== 'disk' && o.pbPct > Math.max(10, acc) + 1e-9) warn('2', `${name(i)}: back pressure ${fmt(o.pbPct)} % of the set pressure. If it is built-up back pressure, API limits it for conventional valves to the allowable overpressure (${fmt(acc)} %); superimposed back pressure changes the set pressure. Consider a balanced bellows or pilot-operated valve.`);
    if (o?.ok && valve === 'pilot' && o.pbPct > 0) warn('2', `${name(i)}: pilot-operated valve with back pressure: check the pilot venting and back-pressure limits with the manufacturer.`);
    if (c.values.acc !== undefined && !(acc >= 0)) warn('2', `${name(i)}: accumulation must be 0 % or more.`);
    return o;
  });
  // governing case: the largest area
  let gov = -1;
  outs.forEach((o, i) => { if (o?.ok && (gov < 0 || o.A > outs[gov]!.A)) gov = i; });
  const orif = gov >= 0 ? pickOrifice(outs[gov]!.A / n) : undefined, Aorif = orif ? API526[orif.i].a * IN2 : NaN, letter = orif && API526[orif.i].d;

  const caseRuns = cases.map((c, i): PsvCaseRun => {
    const o = outs[i], q = sheet(PSV_UNITS, units, PSV_CAT, c.values), { show } = q, ok = o?.ok ? o : undefined;
    for (const k of ['W', 'Pb', 'T', 'rho', 'mu', 'v9', 'M', 'Z', 'k', 'x', 'om']) q.read(k, k === 'Pb' ? (x) => x >= 0 : k === 'x' ? (x) => x >= 0 && x <= 100 : (x) => x > 0);
    show('P1', P1s[i] > PATM ? P1s[i] : undefined, 'p'); show('op', ok?.op); q.say('regime', o?.regime);
    show('A', ok?.A, 'orif'); show('An', ok && ok.A / n, 'orif'); show('Asum', o?.Asum, 'orif');
    show('share', ok && orif && ok.A / (n * Aorif * orif.n) * 100); show('Wr', ok && orif && ratedFlow(si(c, 'W'), ok.A, n, Aorif * orif.n), 'mflow');
    show('Kc', o?.Kc ?? kcDefault(device)); show('Kp', o?.Kp); show('Q', o?.Q); show('Re', o?.Re); show('Kv', o?.Kv);
    show('Pcf', o?.Pcf, 'p'); show('C', o?.C); if (o?.F2 === undefined) q.say('F2', ok && c.phase === 'vapour' ? '—' : undefined); else show('F2', o.F2);
    show('Kn', o?.Kn); show('Ksh', o?.Ksh); show('v0', o?.v0, 'svol'); show('omega', o?.omega); show('etac', o?.etac); show('G', o?.G);
    const r = c.phase === 'vapour' && dout > 0 && ok ? reactionForce(si(c, 'W'), si(c, 'T'), si(c, 'M'), si(c, 'k'), dout) : undefined;
    show('Pex', r?.Pexit, 'p'); show('F', r?.F, 'force');
    return { o, outputs: q.outputs, invalid: q.invalid, soft: { acc: presetAccum(c.scen, n), Kd: o?.Kd ?? kdDefault(c.phase, device, cert), Kb: o?.Kb, Kw: o?.Kw } };
  });
  if (orif && orif.n > 1) warn('2', `The governing case needs more than the largest API 526 orifice (T, 26 in²) per valve: ${orif.n} × T, or more operating valves (step 1), or a larger non-API 526 valve.`);

  // valve body for the hottest case and the highest back pressure
  s.say('orif', letter ? `${orif!.n > 1 ? `${orif!.n} × ` : ''}${letter}, ${fmt(fromSI(unit('orif'), Aorif))} ${shortUnit(units.orif)}${n > 1 ? `, ${n} valves` : ''}` : undefined);
  let body: Body526 | undefined;
  if (device === 'disk') {
    s.say('vtype', 'Rupture disk only: no valve body; the disk needs a net flow area of at least A (API 520 Part I 3.11).');
    for (const k of ['trange', 'body', 'cls', 'plim', 'olim']) s.say(k, undefined);
  } else {
    const Ts = cases.map((c) => si(c, 'T')).filter((t) => t > 0), Pbs = cases.map((c) => si(c, 'Pb')).filter((p) => p >= 0), T = Ts.length ? Math.max(...Ts) : NaN;
    if (letter && !Number.isFinite(T)) warn('3', 'Type the relieving temperature of at least one case to choose the valve body.');
    body = valve526(s, '3', { letter, valve, mat, Ps, T, Pb: Pbs.length ? Math.max(...Pbs) : PATM, several: true });
  }
  return { ...s.result(), cases: caseRuns, Ps, n, gov, orif, Aorif, body };
}

// ── inputs and results for links and the AI Connector: one relief case ──
const { num, pick, outUnit, outs } = builder(PSV_UNITS, PSV_DEFAULT_UNITS), need = { required: always, limits: 'above 0' };
const valveIn = is('device', 'valve', 'combo'), gasProps = is('phase', 'vapour', 'twophase'), liquid = is('phase', 'liquid', 'twophase'), two = is('phase', 'twophase'), factor = 'above 0, up to 1';
const DESIGN_KEYS = ['Ps', 'MAWP', 'n', 'Kc', 'dout'];
export const psvSpec: ToolSpec = {
  slug: 'psv', lists: PSV_UNITS, defaults: PSV_DEFAULT_UNITS, fixedAtm: true, main: ['A'],
  about: 'Pressure relief valve or rupture disk by API 520 Part I: required effective area for vapour, liquid, steam or two-phase relief (omega method), API 526 orifice letter and valve body, reaction force of an open discharge. The relief rate W is an input, except that the two fire tools (psv-liquid-filled-vessel, psv-gas-filled-vessel) calculate it. From here one relief case per run; the page compares up to 8.',
  words: 'safety relief valve psv prv sizing orifice letter api 520 526 relief case blocked outlet fire steam two-phase flashing bellows pilot rupture disk reaction force',
  hint: 'Several relief cases: run each with the same valve and compare the areas the tool gives; the largest governs. T also chooses the valve body, so give it for liquids and saturated steam too. Accumulation, Kd, Kb and Kw left out = the API values for the case. Two-phase: omega-from v9 needs v9, the specific volume of the mixture at 90 % of P1 from a flash calculation.',
  fields: [
    pick('device', 'device', 'Device', [['valve', 'Valve'], ['combo', 'Valve + rupture disk'], ['disk', 'Rupture disk only']], 'valve'), pick('valve', 'valve', 'Valve type', VALVES, 'conventional', { when: valveIn, required: always }),
    pick('liquid-capacity', 'cert', 'Liquid capacity', [['yes', 'Certified'], ['no', 'Not certified']], 'yes', { when: (c) => valveIn(c) && liquid(c) }), pick('material', 'mat', 'Body material', MATERIALS, 'cs', { when: valveIn }),
    pick('scenario', 'scen', 'Relief scenario; sets the accumulation', SCENARIOS.map((x) => [x.id, x.label]), 'blocked', { required: always }), pick('phase', 'phase', 'Phase at the valve inlet', PHASES, 'vapour', { required: always }),
    num('Pset', 'Ps', 'Set pressure', 'p', { required: always, limits: 'above atmospheric' }), num('MAWP', 'MAWP', 'Maximum allowable working pressure; left out = Pset', 'p', { limits: 'above atmospheric' }), num('n', 'n', 'Operating valves', '', { default: '1', limits: 'whole number, 1 or more' }),
    num('Kc', 'Kc', 'Combination factor of the disk upstream', '', { when: is('device', 'combo'), default: '0.9', limits: factor }),
    num('W', 'W', 'Relief rate, total', 'mflow', need), num('Pb', 'Pb', 'Total back pressure', 'p', { required: always, limits: '0 or more absolute, below the relieving pressure' }), num('T', 'T', 'Relieving temperature; steam: left out = saturated', 'temp', { required: gasProps, limits: 'above absolute zero' }),
    num('accumulation', 'acc', 'Allowable accumulation over MAWP; left out = 21 % fire, 16 % several valves, 10 % one valve', '%', { limits: '0 or more' }),
    num('M', 'M', 'Molar mass of the vapour', 'kg/kmol|g/mol', { ...need, when: gasProps }), num('Z', 'Z', 'Compressibility factor', '', { when: gasProps, default: '1', limits: 'above 0' }), num('k', 'k', 'Ratio of specific heats cp/cv', '', { ...need, when: gasProps }),
    num('rho', 'rho', 'Liquid density', 'dens', { ...need, when: liquid }), num('mu', 'mu', 'Liquid viscosity', 'mu', { ...need, when: liquid }), num('x0', 'x', 'Vapour mass fraction at the inlet', '%', { when: two, required: always, limits: '0 to 100 %' }),
    pick('omega-from', 'omm', 'Omega parameter from', OMEGAS, 'v9', { when: two, required: always }), num('v9', 'v9', 'Specific volume of the mixture at 0.9·P1', 'svol', { ...need, when: (c) => two(c) && c.omm === 'v9' }), num('omega', 'om', 'Omega parameter', '', { ...need, when: (c) => two(c) && c.omm === 'typed' }),
    num('Kd', 'Kd', 'Coefficient of discharge; left out = API value for the phase', '', { limits: factor }), num('Kb', 'Kb', 'Back-pressure correction, vapour, steam or two-phase; left out = API value', '', { when: (c) => c.phase !== 'liquid', limits: factor }), num('Kw', 'Kw', 'Back-pressure correction, liquid; left out = API value', '', { when: is('phase', 'liquid'), limits: factor }),
    num('d-out', 'dout', 'Outlet inside diameter, to get the reaction force of an open discharge (vapour)', 'len', { when: is('phase', 'vapour'), limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-area', 'orif', 'Areas'), outUnit('unit-force', 'force', 'Reaction force'), outUnit('unit-p', 'p', 'Pressures')],
  outputs: [...outs([
    ['P1', 'Relieving pressure', 'p'], ['op', 'Overpressure above set', '%'], ['regime', 'Flow'], ['A', 'Required effective area', 'orif'], ['An', 'Required area per valve', 'orif'], ['Asum', 'Sum of vapour and liquid areas, for comparison only', 'orif'],
    ['orif', 'API 526 orifice'], ['share', 'Share of the installed area', '%'], ['Wr', 'Rated flow per valve', 'mflow'],
    ['Kd', 'Coefficient of discharge'], ['Kc', 'Combination correction'], ['Kb', 'Back-pressure correction, vapour'], ['Kw', 'Back-pressure correction, liquid'], ['Kp', 'Overpressure correction'], ['Q', 'Volume flow per valve', 'L/min'], ['Re', 'Reynolds number'], ['Kv', 'Viscosity correction'],
    ['Pcf', 'Critical flow pressure', 'p'], ['C', 'Gas coefficient'], ['F2', 'Subcritical flow coefficient'], ['Kn', 'Napier correction'], ['Ksh', 'Superheat correction'], ['v0', 'Specific volume at the inlet', 'svol'], ['omega', 'Omega parameter'], ['etac', 'Critical pressure ratio'], ['G', 'Mass flux', 'kg/(m²·s)'],
    ['Pex', 'Static pressure at the outlet', 'p'], ['F', 'Reaction force', 'force'],
  ]), ...BODY_OUTS],
  hide: (k, c, v) => (k === 'An' && !((v.n ?? 1) > 1)) || (k === 'omega' && c.omm === 'typed') || (['Kb', 'Kw'].includes(k) && (k === 'Kw') !== (c.phase === 'liquid')),
  run: (c, units, values) => {
    const r = runPsv({ device: c.device as Device, valve: c.valve as Valve, cert: c.cert === 'yes', mat: c.mat as Mat526, units: units as Record<PsvCat, string>, design: Object.fromEntries(DESIGN_KEYS.map((k) => [k, values[k]])), cases: [psvCase(c, values)] }), x = r.cases[0];
    const over = Object.fromEntries(['Kd', 'Kb', 'Kw'].map((k) => [k, values[k] !== undefined && !(values[k]! > 0 && values[k]! <= 1)]));
    const notes = [...(values.MAWP === undefined ? ['MAWP: equal to the set pressure'] : []), ...(values.acc === undefined ? [`Accumulation: ${x.soft.acc} %`] : [])];
    return { ...r, outputs: { ...r.outputs, ...x.outputs, Kd: x.soft.Kd, Kb: x.soft.Kb, Kw: x.soft.Kw }, invalid: { ...r.invalid, ...x.invalid, ...over, acc: (values.acc ?? 0) < 0 }, notes };
  },
};
/** the one relief case of a link */
export const psvCase = (c: Choices, values: Values): PsvCase =>
  ({ name: SCENARIOS.find((x) => x.id === c.scen)!.label, scen: c.scen, phase: c.phase as Phase, omm: c.omm as OmegaMode, values: Object.fromEntries(Object.entries(values).filter(([k]) => !DESIGN_KEYS.includes(k))) });
