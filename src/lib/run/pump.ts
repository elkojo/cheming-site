// Pump: input checks, results and warnings, shared by the page (PumpCalc.astro) and the AI Connector.
import { pump, type PumpInput, type PumpResult } from '../calc/pump.ts';
import { GPM, PUMP_DEFAULT_UNITS, PUMP_UNITS, SS_US, type PumpCat } from '../calc/pump-units.ts';
import { always, builder, is, type Given, type ToolSpec } from './spec.ts';
import { asShown, fmt, sheet, type RunResult, type Values } from './types.ts';

export const PUMP_CAT: Record<string, PumpCat> = {
  mN: 'mflow', qN: 'vflow', rho: 'rho', pv: 'p', pos: 'p', elsg: 'len', lll: 'len', elclg: 'len', dpSeq: 'dp', dpSfr: 'dp',
  pt: 'p', elclt: 'len', dpDeq: 'dp', dpDfe: 'dp', dpDfr: 'dp', dpCv: 'dp', nss: 'ss', margin: 'len', pds: 'pg', hll: 'len',
};
const OUTCAT: Record<string, PumpCat> = {
  m: 'mflow', q: 'vflow', pstat: 'dp', dpSeq: 'dp', dpSfr: 'dp', ps: 'p', pclt: 'dp', dpDeq: 'dp', dpDfe: 'dp', dpDfr: 'dp', dpCv: 'dp',
  pd: 'p', dp: 'dp', h: 'len', hsys: 'len', npsha: 'len', elsMin: 'len', whp: 'power', bhp: 'power', drv: 'power',
};

export interface PumpRunInput {
  given: 'mass' | 'vol'; eyes: 1 | 2; driver: 'motor' | 'turbine';
  /** rated efficiency typed, or the Branan / GPSA estimate */
  effmode: 'typed' | 'est';
  /** cases 1 and 2 (normal, minimum) have an efficiency of their own; otherwise they follow the rated one */
  effOwn: [boolean, boolean];
  names: string[];
  units: Record<PumpCat, string>;
  values: Values;
}
export interface PumpRun extends RunResult {
  view?: { x: PumpInput; r: PumpResult };
  /** efficiency fields that follow the rated one */
  follow: number[];
  /** text on the efficiency estimate (HTML) */
  effNote: string;
}

export function runPump({ given, eyes, driver, effmode, effOwn, names, units, values }: PumpRunInput): PumpRun {
  const v = { ...values }, s = sheet(PUMP_UNITS, units, PUMP_CAT, v), { read, show } = s;
  const pos = (x: number) => x > 0, nonneg = (x: number) => x >= 0, any = (x: number) => Number.isFinite(x), whole = (x: number) => x >= 1 && Number.isInteger(x);
  const rho = read('rho', pos);
  let m: number;
  if (given === 'mass') { m = read('mN', pos); s.fill('qN', m / rho); } else { m = read('qN', pos) * rho; s.fill('mN', m); }
  const pct = [0, 1, 2].map((i) => read(`pct${i}`, pos, null)) as [number, number, number];
  const effOk = (x: number) => x > 0 && x <= 100, effR = effmode === 'est' ? NaN : read('eff0', effOk, null);
  const x: PumpInput = {
    m, rho, pv: read('pv', nonneg), n: read('n', whole, null), pct,
    pos: read('pos', pos), elsg: read('elsg', any), lll: read('lll', any), elclg: read('elclg', any),
    dpSeq: read('dpSeq', nonneg), dpSfr: read('dpSfr', nonneg),
    pt: read('pt', pos), elclt: read('elclt', any), dpDeq: read('dpDeq', nonneg), dpDfe: read('dpDfe', nonneg), dpDfr: read('dpDfr', nonneg), dpCv: read('dpCv', nonneg),
    rso: read('rso', (n) => n > 0 && n < 200, null) / 100, N: read('N', pos, null), eyes, stages: read('stages', whole, null),
    nss: read('nss', pos), margin: read('margin', nonneg),
    pds: read('pds', pos), hll: read('hll', any), driver, trip: read('trip', (n) => n >= 100 && n < 200, null) / 100,
    eff: [effR / 100, NaN, NaN], effDrv: read('effDrv', effOk, null) / 100,
  };
  if (driver === 'motor') x.trip = 1;
  // the flow-and-hydraulics core must be complete for any result
  const core = [x.m, x.rho, x.n, ...x.pct, x.pos, x.elsg, x.lll, x.elclg, x.dpSeq, x.dpSfr, x.pt, x.elclt, x.dpDeq, x.dpDfe, x.dpDfr, x.dpCv, x.rso];
  const follow: number[] = [];
  let r: PumpResult | undefined;
  if (core.every(Number.isFinite)) {
    const probe = pump({ ...x, eff: [1, 1, 1], effDrv: 1 });   // hydraulics only (efficiency estimate, head)
    if (effmode === 'est') { s.fill('eff0', probe.effEst); v.eff0 = s.filled.eff0 === undefined ? undefined : asShown(s.filled.eff0); x.eff[0] = probe.effEst / 100; }
    for (const i of [1, 2]) {
      if (!effOwn[i - 1] && Number.isFinite(x.eff[0])) { v[`eff${i}`] = v.eff0; follow.push(i); }
      x.eff[i] = read(`eff${i}`, effOk, null) / 100;
    }
    r = pump(x);
    if (probe.hr <= 0) r = undefined;
  } else if (effmode === 'est') s.fill('eff0', NaN);

  for (let i = 0; i < 3; i++) {
    const c = r?.cases[i], valid = !!c && Number.isFinite(c.npsha) && Number.isFinite(r!.npshr);
    for (const [k, cat] of Object.entries(OUTCAT)) show(`${k}-${i}`, c ? (c as unknown as Record<string, number>)[k] : undefined, cat);
    show(`ratio-${i}`, c?.ratio);
    s.outputs[`ok-${i}`] = valid ? (c!.npshOk ? 'sufficient' : 'insufficient') : '';
  }
  show('hso0', r?.hso0, 'len'); show('npshrCl', r?.npshrCl, 'len'); show('npshr', r?.npshr, 'len'); show('hvp', r?.hvp, 'len');
  show('ns', r?.ns, 'ss'); show('u', r?.u, 'vel'); show('dImp', r?.dImp, 'dia');
  show('hso', r?.hso, 'len'); show('pdd', r?.pdd, 'pg'); show('drvRating', r?.drvRating, 'power');

  const warnings: string[] = [], L = (h: number) => s.text(h, 'len');
  let effNote = '';
  if (r) {
    r.cases.forEach((c, i) => {
      if (i > 0 && c.dpCv < 0) warnings.push(`${names[i]}: the pump curve lies below the system: the pump cannot deliver this flow (control-valve Δp negative). Check the case % or the rise to shut-off.`);
      if (Number.isFinite(c.npsha) && Number.isFinite(r!.npshr) && !c.npshOk) warnings.push(`${names[i]}: NPSH available ${L(c.npsha)} is below the required ${L(r!.npshr)}; raise the suction vessel to at least ${L(c.elsMin)}.`);
      if (i > 0 && c.pct > r!.cases[0].pct) warnings.push(`${names[i]} has more flow than the rated case: the pump is sized at the first case, beyond it the curve is extrapolated.`);
      if (c.ps < x.pv) warnings.push(`${names[i]}: suction pressure below the vapour pressure.`);
    });
    effNote = `Branan / GPSA estimate at the rated point: ${fmt(r.effEst)} %` + (r.effEstInRange ? ' (inside its range).' : `, <b>outside its range</b> (head ${fmt(r.hr / 0.3048)} ft, flow ${fmt(r.qr / GPM)} US gpm; valid 50–300 ft and 100–1000 gpm), use with care.`) + ' Efficiencies of the other cases start equal to the rated one; at part load the real efficiency is lower, so type the vendor values.';
  }
  const notes = effmode === 'est' && effNote ? [`Pump efficiency not given. ${effNote}`] : follow.length ? ['Efficiency of the other cases: as the rated case'] : [];
  if (s.bad) warnings.push('Some inputs are invalid (red border).');
  return { outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnings, follow, effNote, notes, view: r ? { x, r } : undefined };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(PUMP_UNITS, PUMP_DEFAULT_UNITS);
const flow = { limits: 'above 0; give exactly one of M and V', unused: 'give only one of M and V', required: (_: unknown, g: Given) => !g.has('mN') && !g.has('qN') };
const need = (limits?: string) => ({ required: always, ...(limits ? { limits } : {}) }), zero = '0 or more', pct = 'above 0, up to 100 %';
const perCase = (k: string, label: string, u?: string): [string, string, string?][] => ['rated', 'normal', 'minimum'].map((n, i) => [`${k}-${i}`, `${label}, ${n} case`, u]);
export const pumpSpec: ToolSpec = {
  slug: 'pump', lists: PUMP_UNITS, defaults: PUMP_DEFAULT_UNITS, fixedAtm: true, main: ['h-0'], none: 'The discharge pressure must be above the suction pressure (positive pump head)',
  about: 'Centrifugal pump circuit for three flow cases (rated, normal, minimum): suction and discharge pressure, differential head, control-valve pressure drop on a generic pump curve, NPSH available against an estimate of NPSH required, specific speed, impeller estimate, maximum discharge pressure (API 610), power and driver rating. Line losses are inputs: it does not calculate them. No viscosity correction, no vendor curve.',
  words: 'centrifugal npsh head suction discharge impeller motor shutoff hydraulic power circuit',
  hint: 'M or V is the TOTAL NORMAL flow of all operating pumps; the rated case is rated-pct of it. All losses and dp-cv are at the RATED flow. Elevations and LLL: Els + LLL - Elc is the static head on the suction side. If the user says there is no such loss, enter 0.',
  fields: [
    inferred('given', (g) => (g.has('mN') || !g.has('qN') ? 'mass' : 'vol')), inferred('effmode', (g) => (g.has('eff0') ? 'typed' : 'est')),
    num('M', 'mN', 'Normal mass flow, total', 'mflow', { ...flow, when: is('given', 'mass') }), num('V', 'qN', 'Normal volume flow, total', 'vflow', { ...flow, when: is('given', 'vol') }),
    num('rho', 'rho', 'Density at operating temperature', 'rho', need('above 0')), num('Pv', 'pv', 'Vapour pressure at operating temperature', 'p', need('0 or more absolute')),
    num('pumps', 'n', 'Pumps operating in parallel', '', { default: '1', limits: 'whole number, 1 or more' }),
    num('rated-pct', 'pct0', 'Rated flow, % of normal', '%', { default: '120', limits: 'above 0' }), num('normal-pct', 'pct1', 'Normal case, % of normal', '%', { default: '100', limits: 'above 0' }), num('min-pct', 'pct2', 'Minimum flow, % of normal', '%', { default: '50', limits: 'above 0' }),
    num('Pos', 'pos', 'Suction vessel pressure', 'p', need('above 0 absolute')), num('Els', 'elsg', 'Suction vessel elevation above grade', 'len', need()), num('LLL', 'lll', 'Low liquid level above that elevation', 'len', need()), num('Elc', 'elclg', 'Pump centreline above grade', 'len', need()),
    num('dps-eq', 'dpSeq', 'Suction side: equipment pressure loss', 'dp', { default: '0 bar', limits: zero }), num('dps-line', 'dpSfr', 'Suction side: line pressure loss', 'dp', need(zero)),
    num('Pt', 'pt', 'Maximum terminal pressure at the delivery point', 'p', need('above 0 absolute')), num('Elt', 'elclt', 'Terminal point above the pump centreline', 'len', need()),
    num('dpd-eq', 'dpDeq', 'Discharge side: equipment pressure loss', 'dp', { default: '0 bar', limits: zero }), num('dpd-meter', 'dpDfe', 'Discharge side: flow meter pressure loss', 'dp', { default: '0 bar', limits: zero }),
    num('dpd-line', 'dpDfr', 'Discharge side: line pressure loss', 'dp', need(zero)), num('dp-cv', 'dpCv', 'Control valve pressure drop', 'dp', need(zero)),
    num('Rso', 'rso', 'Rise of head from the rated point to shut-off', '%', { default: '30', limits: 'above 0, below 200 %' }),
    num('N', 'N', 'Rotational speed', 'rpm', { default: '2950', limits: 'above 0' }), num('stages', 'stages', 'Number of stages', '', { default: '1', limits: 'whole number, 1 or more' }),
    pick('impeller', 'eyes', 'Impeller', [['1', 'Single suction'], ['2', 'Double suction']], '1'),
    num('Nss', 'nss', 'Suction specific speed', 'ss', { default: `${(9000 * SS_US).toFixed(2)} ${PUMP_DEFAULT_UNITS.ss}`, limits: 'above 0' }), num('npsh-margin', 'margin', 'NPSH safety margin', 'len', { default: '0.6 m', limits: zero }),
    pick('driver', 'driver', 'Driver', [['motor', 'Electric motor'], ['turbine', 'Steam turbine']], 'motor'),
    num('trip', 'trip', 'Trip speed, % of rated speed (turbine)', '%', { default: '110', when: is('driver', 'turbine'), limits: '100 % or more, below 200 %' }),
    num('Pds', 'pds', 'Suction vessel design pressure (for the maximum discharge pressure)', 'pg', { limits: 'above 0 absolute' }), num('HLL', 'hll', 'Suction vessel HLL above the pump centreline (for the maximum discharge pressure)', 'len'),
    num('eta', 'eff0', 'Pump efficiency, rated case; left out = Branan / GPSA estimate', '%', { limits: pct }), num('eta-normal', 'eff1', 'Pump efficiency, normal case; left out = as rated', '%', { limits: pct }), num('eta-min', 'eff2', 'Pump efficiency, minimum case; left out = as rated', '%', { limits: pct }),
    num('eta-drv', 'effDrv', 'Driver efficiency', '%', { default: '95', limits: pct }),
  ],
  outUnits: [outUnit('unit-power', 'power', 'Powers'), outUnit('unit-Q', 'vflow', 'Volume flows'), outUnit('unit-M', 'mflow', 'Mass flows'), outUnit('unit-dp', 'dp', 'Pressure differences'), outUnit('unit-head', 'len', 'Heads and elevations'), outUnit('unit-impeller', 'dia', 'Impeller diameter'), outUnit('unit-speed', 'vel', 'Tip speed'), outUnit('unit-Pdd', 'pg', 'Maximum discharge pressure')],
  outputs: outs([
    ...perCase('m', 'Mass flow, total', 'mflow'), ...perCase('q', 'Capacity per pump', 'vflow'), ...perCase('ps', 'Pump suction pressure', 'p'), ...perCase('pd', 'Pump discharge pressure', 'p'),
    ...perCase('dp', 'Pump differential pressure', 'dp'), ...perCase('h', 'Pump differential head', 'len'), ...perCase('hsys', 'System head without control valve', 'len'), ...perCase('dpCv', 'Control valve pressure drop', 'dp').slice(1),
    ['hso0', 'Shut-off head at rated speed', 'len'], ['npshrCl', 'NPSH required at the centreline, estimate', 'len'], ['npshr', 'Total NPSH required, with margin', 'len'],
    ...perCase('npsha', 'NPSH available', 'len'), ...perCase('ratio', 'Ratio of NPSH available to required'), ['hvp', 'Vapour pressure head', 'len'], ...perCase('ok', 'NPSH check'), ...perCase('elsMin', 'Minimum suction vessel elevation', 'len'),
    ['ns', 'Specific speed', 'ss'], ['u', 'Impeller tip speed, estimate', 'vel'], ['dImp', 'Impeller diameter, estimate', 'dia'],
    ['hso', 'Shut-off head for the maximum discharge pressure', 'len'], ['pdd', 'Maximum discharge pressure (piping design)', 'pg'],
    ...perCase('whp', 'Hydraulic power per pump', 'power'), ...perCase('bhp', 'Shaft power per pump', 'power'), ...perCase('drv', 'Driver input power', 'power'), ['drvRating', 'Minimum driver rating', 'power'],
  ]),
  run: (c, units, values) => runPump({ given: c.given as 'mass', eyes: +c.eyes as 1, driver: c.driver as 'motor', effmode: c.effmode as 'est', effOwn: [values.eff1 !== undefined, values.eff2 !== undefined], names: ['Rated', 'Normal', 'Minimum'], units: units as Record<PumpCat, string>, values }),
};
