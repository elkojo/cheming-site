// Pressurizing and Depressurizing: input checks, results and warnings, shared by the page (PrsCalc.astro) and the AI Connector.
import { STYLES } from '../calc/cv.ts';
import { api521Target, boreForTime, cvForTime, PATM, run, STD_T, stdFlow, timeAt, type Case, type Device, type Result } from '../calc/prs.ts';
import { PRS_DEFAULT_UNITS, PRS_UNITS, shortUnit, type PrsCat } from '../calc/prs-units.ts';
import { fromSI } from '../calc/units.ts';
import { always, builder, is, opt, type Choices, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

export const PRS_CAT: Record<string, PrsCat> = { V: 'vol', T0: 'temp', Ts: 'temp', P0: 'p', Pend: 'p', Pext: 'p', Pdes: 'p', d: 'len', D: 'len', mu: 'mu' };

export interface PrsRunInput {
  mode: Case['mode']; thermo: Case['thermo']; /** key of STD_T */ std: string; dev: 'valve' | 'orifice';
  /** time for a device, or device for a target time */ calc: 'time' | 'size';
  /** valve style for the choice of a size, or 'typed' */ style: string;
  units: Record<PrsCat, string>; values: Values;
}
export interface PrsRun extends RunResult { last?: { r: Result; c: Case; P50?: number; Pfire?: number }; P50?: number; /** target time in s */ target: number; /** API RP 521 check in words */ verdict: string }

export function runPrs({ mode, thermo, std, dev: kind, calc, style, units, values }: PrsRunInput): PrsRun {
  const s = sheet(PRS_UNITS, units, PRS_CAT, values), { read, show, warn } = s, pos = (x: number) => x > 0, dep = mode === 'depress', sizing = calc === 'size';
  const V = read('V', pos), M = read('M', pos), Z = read('Z', pos), k = read('k', (x) => x > 1 && x < 2), T0 = read('T0', pos), Ts = dep ? T0 : read('Ts', pos);
  const P0 = read('P0', pos), Pend = read('Pend', pos), Pext = read('Pext', pos), c: Case = { mode, thermo, gas: { M, Z, k }, V, P0, Pend, T0, Pext, Ts };
  if ([P0, Pend, Pext].every(Number.isFinite)) {
    if (dep && !(P0 > Pend)) warn('2', 'Depressurizing: the end pressure must be below the start pressure.');
    if (dep && !(Pend > Pext)) warn('2', 'The end pressure must be above the back pressure (the flow stops at the back pressure; the time would be infinite).');
    if (!dep && !(P0 < Pend)) warn('2', 'Pressurizing: the end pressure must be above the start pressure.');
    if (!dep && !(Pend < Pext)) warn('2', 'The end pressure must be below the supply pressure.');
  }
  // API 521 targets
  const Pdes = dep ? read('Pdes', (x) => x > PATM) : NaN, target = dep && Number.isFinite(Pdes) ? api521Target(Pdes) : undefined, P50 = target?.half, Pfire = target?.fire;
  show('P50', P50, 'p'); show('Pfire', Pfire, 'p');

  // device
  let dev: Device | undefined;
  const tsz = sizing ? read('tsz', pos) * 60 : NaN, caseOk = [V, M, Z, k, T0, Ts, P0, Pend, Pext].every(Number.isFinite);
  for (const o of ['cvReq', 'dReq', 'betaReq', 'pickSize']) show(o, undefined);
  if (kind === 'valve') {
    const cv = read('cv', pos), xt = read('xt', (x) => x > 0 && x < 1.2);
    if (!sizing) { if (Number.isFinite(cv) && Number.isFinite(xt)) dev = { kind, cv, xt }; }
    else if (caseOk && Number.isFinite(xt) && tsz > 0) {
      const req = cvForTime(c, xt, tsz), st = STYLES.find((x) => x.id === style);
      show('cvReq', req);
      if (Number.isFinite(req)) dev = { kind, cv: req, xt };
      if (st) {
        const fit = st.sizes.find((z) => { const r = run(c, { kind, cv: z.cv, xt: z.xt }, 400); return r.ok && r.t <= tsz * (1 + 1e-9); });
        s.say('pickSize', fit ? `${fit.size}″ (Cv ${fit.cv}, xT ${fit.xt}): ${fmt(fromSI(s.unit('time'), run(c, { kind, cv: fit.cv, xt: fit.xt }).t))} ${shortUnit(units.time)}` : 'none of the listed sizes is large enough: several valves in parallel');
      }
    }
  } else {
    const D = read('D', pos), mu = read('mu', pos);
    c.gas.mu = mu;
    if (sizing) {
      if (caseOk && D > 0 && mu > 0 && tsz > 0) {
        const b = boreForTime(c, D, tsz);
        show('dReq', b.d, 'len'); show('betaReq', b.d / D);
        if (!b.reachable) warn('3', 'Even the largest useful bore (β near its maximum) does not reach the target time: use several orifices, a larger pipe or a valve.');
        dev = { kind, d: b.d, D };
      }
    } else {
      const d = read('d', pos);
      if (d > 0 && D > 0 && mu > 0) { dev = { kind, d, D }; if (d / D > 0.75 || d / D < 0.1) warn('3', `β = ${fmt(d / D)}: outside ISO 5167-2 limits (0.10–0.75); the result is an estimate.`); }
    }
  }

  // transient
  const r = caseOk && dev ? run(c, dev) : undefined;
  if (r && !r.ok && r.why && !s.by['2']) warn('4', r.why);
  const last = r?.ok ? { r, c, P50, Pfire } : undefined, tStd = STD_T[std];
  show('t', last?.r.t, 'time'); show('dm', last?.r.dm, 'mass'); show('W0', last?.r.W0, 'mflow'); show('Wend', last?.r.Wend, 'mflow');
  show('Q0', last && stdFlow(last.r.W0, M, tStd), 'qstd'); show('Qend', last && stdFlow(last.r.Wend, M, tStd), 'qstd'); show('Tend', last?.r.Tend, 'temp');
  const at = (key: string, P: number | undefined) => {
    const t = last && P !== undefined ? timeAt(last.r, P) : NaN;
    if (last && P !== undefined && !Number.isFinite(t)) s.say(key, 'not reached (end pressure higher)'); else show(key, t, 'time');
    return t;
  };
  const t50 = at('t50', P50), tf = at('tfire', Pfire), tgt = read('ttgt', pos) * 60;
  let verdict = '';
  if (last && P50 !== undefined && tgt > 0) {
    const ok = (t: number) => (Number.isFinite(t) ? (t <= tgt ? '✓ within' : '✗ beyond') : '–');
    verdict = `Target ${fmt(tgt / 60)} min: 50 % of design ${ok(t50)}, fire target ${ok(tf)}.`;
    if (P0 <= P50) warn('2', 'The start pressure is already at or below 50 % of the design pressure.');
  }
  const temp = (t: number) => `${fmt(fromSI(s.unit('temp'), t))} ${shortUnit(units.temp)}`;
  if (last && thermo === 'adiabatic' && dep) warn('4', `Adiabatic blowdown: the gas cools to ${temp(last.r.Tmin)}. Check the minimum design metal temperature and hydrate or liquid formation; the real gas (and the metal) stays warmer because of heat from the walls.`);
  if (last && thermo === 'adiabatic' && !dep) warn('4', `Adiabatic filling: the gas heats up to ${temp(last.r.Tmax)} (at most k·T<sub>s</sub>).`);
  return { ...s.result(), last, P50, target: tgt, verdict };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(PRS_UNITS, PRS_DEFAULT_UNITS), need = { required: always, limits: 'above 0' }, abs = 'above 0 absolute';
const valve = is('dev', 'valve'), orifice = is('dev', 'orifice'), press = is('mode', 'press'), dep = is('mode', 'depress'), time = is('calc', 'time'), size = is('calc', 'size');
const typedValve = (c: Choices) => valve(c) && c.style === 'typed', styled = (c: Choices) => valve(c) && c.style !== 'typed';
/** Cv and xT of the chosen valve size, as the page fills them in */
const sizeOf = (c: Choices) => (styled(c) ? STYLES.find((x) => x.id === c.style)!.sizes.find((z) => z.size === c.size) : undefined);
export const prsSpec: ToolSpec = {
  slug: 'pressurization-depressurization', lists: PRS_UNITS, defaults: PRS_DEFAULT_UNITS, fixedAtm: true, main: ['t'], none: 'The end pressure is not reached with these values',
  about: 'Time to depressurize (vent, blow down) or pressurize a gas volume through a control valve or a restriction orifice, or the valve Cv or orifice bore for a target time, isothermal or adiabatic, with the API RP 521 depressuring check. One gas volume with constant Z; no liquid flashing, no heat from a fire, no line pressure drop.',
  words: 'blowdown blow-down depressuring depressurisation venting filling pressurisation vessel time emergency edp bdv valve orifice api 521 transient cooling',
  hint: `calculate = time needs the device (valve: Cv and xT, or a style and size; orifice: bore), calculate = size needs t-target. Pext is the back pressure when depressurizing, the supply pressure when pressurizing. P-design adds the API RP 521 check (50 % of the design pressure and the fire target within t-api). Isothermal suits slow venting over hours, adiabatic fast blowdown over minutes. Valve sizes by style: ${STYLES.map((x) => `${x.id}: ${x.sizes.map((z) => z.size).join(', ')}`).join('; ')}.`,
  fields: [
    pick('process', 'mode', 'Process', [['depress', 'Depressurize'], ['press', 'Pressurize']], 'depress', { required: always }), pick('gas-behaviour', 'thermo', 'Gas in the vessel', [['isothermal', 'Isothermal'], ['adiabatic', 'Adiabatic']], 'isothermal'),
    pick('device', 'dev', 'Device', [['valve', 'Control valve'], ['orifice', 'Restriction orifice']], 'valve', { required: always }), pick('calculate', 'calc', 'Calculate', [['time', 'Time for this device'], ['size', 'Device for a target time']], 'time', { required: always }),
    num('V', 'V', 'Gas volume of the system', 'vol', need), num('M', 'M', 'Molar mass', 'kg/kmol|g/mol', need), num('Z', 'Z', 'Compressibility factor, constant', '', { default: '1', limits: 'above 0' }), num('k', 'k', 'Ratio of specific heats cp/cv', '', { required: always, limits: 'between 1 and 2' }),
    num('T0', 'T0', 'Gas temperature in the vessel at the start', 'temp', { required: always, limits: 'above absolute zero' }), num('Ts', 'Ts', 'Supply gas temperature', 'temp', { when: press, required: always, limits: 'above absolute zero' }),
    num('P0', 'P0', 'Vessel pressure at the start', 'p', { required: always, limits: abs }), num('Pend', 'Pend', 'Vessel pressure at the end', 'p', { required: always, limits: abs }), num('Pext', 'Pext', 'Back pressure at the outlet of the device, or supply pressure when pressurizing', 'p', { required: always, limits: abs }),
    inferred('api', (g) => (g.has('Pdes') ? 'yes' : 'no')), num('P-design', 'Pdes', 'Design pressure of the vessel, for the API RP 521 check', 'p', { when: dep, limits: 'above atmospheric' }), num('t-api', 'ttgt', 'Target time of the API RP 521 check', 'min', { when: dep, default: '15', defaultWhen: is('api', 'yes'), limits: 'above 0' }),
    pick('valve-style', 'style', 'Valve style (Fisher representative values)', [['typed', 'Typed Cv and xT'], ...STYLES.map((x): [string, string] => [x.id, x.name])], 'typed', { when: valve }),
    { kind: 'choice', name: 'valve-size', key: 'size', label: 'Valve size, in; when sizing, its xT is used', options: [...new Set(STYLES.flatMap((x) => x.sizes.map((z) => z.size)))].map((x) => opt(x, x)), optionsFor: (c) => (STYLES.find((x) => x.id === c.style) ?? STYLES[0]).sizes.map((z) => opt(z.size, z.size)), default: '2', when: styled, required: always },
    num('Cv', 'cv', 'Valve flow coefficient, fully open', '', { when: (c) => typedValve(c) && time(c), required: always, limits: 'above 0' }), num('xT', 'xt', 'Pressure differential ratio factor of the valve', '', { when: typedValve, required: always, limits: 'above 0, below 1.2' }),
    num('bore', 'd', 'Orifice bore', 'len', { when: (c) => orifice(c) && time(c), required: always, limits: 'above 0, below D' }), num('D', 'D', 'Pipe inside diameter at the orifice', 'len', { when: orifice, ...need }), num('mu', 'mu', 'Gas viscosity', 'mu', { when: orifice, ...need }),
    num('t-target', 'tsz', 'Time to reach the end pressure', 'min', { when: size, ...need }), pick('standard', 'std', 'Standard conditions at 1.01325 bar', [['0C', '0 °C'], ['15C', '15 °C'], ['20C', '20 °C'], ['60F', '60 °F']], '20C'),
  ],
  outUnits: [outUnit('unit-time', 'time', 'Times'), outUnit('unit-mass', 'mass', 'Mass'), outUnit('unit-W', 'mflow', 'Mass flows'), outUnit('unit-Qstd', 'qstd', 'Standard volume flows'), outUnit('unit-p', 'p', 'Pressures'), outUnit('unit-T', 'temp', 'Temperatures'), outUnit('unit-bore', 'len', 'Orifice bore')],
  outputs: outs([
    ['cvReq', 'Required valve coefficient Cv'], ['pickSize', 'Smallest valve of this style for the target'], ['dReq', 'Required orifice bore', 'len'], ['betaReq', 'Diameter ratio d/D'],
    ['t', 'Time to reach the end pressure', 'time'], ['dm', 'Mass vented or added', 'mass'], ['W0', 'Flow at the start', 'mflow'], ['Q0', 'Standard volume flow at the start', 'qstd'], ['Wend', 'Flow at the end', 'mflow'], ['Qend', 'Standard volume flow at the end', 'qstd'], ['Tend', 'Gas temperature at the end', 'temp'],
    ['P50', '50 % of the design pressure', 'p'], ['Pfire', 'Fire target pressure (lower of 6.9 bar g and 50 % of design)', 'p'], ['t50', 'Time to 50 % of the design pressure', 'time'], ['tfire', 'Time to the fire target', 'time'],
  ]),
  hide: (k, c) => k === 'Tend' && c.thermo !== 'adiabatic',
  run: (c, units, values) => {
    const z = sizeOf(c), v = z ? { ...values, cv: z.cv, xt: z.xt } : values;
    const r = runPrs({ mode: c.mode as 'press', thermo: c.thermo as 'adiabatic', std: c.std, dev: c.dev as 'valve', calc: c.calc as 'time', style: c.style, units: units as Record<PrsCat, string>, values: v });
    if (z) r.notes = [`Valve ${c.size}″: Cv ${z.cv}, xT ${z.xt} (Fisher representative values)`];
    return r;
  },
  verdict: (r) => (r as PrsRun).verdict && `API RP 521 check: ${(r as PrsRun).verdict}`,
};
