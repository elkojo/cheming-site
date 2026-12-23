// Heat Exchanger: input checks, results and warnings, shared by the page (HeatExchangerCalc.astro) and the AI Connector.
import { designU, rate, shellsNeeded, size, tubes, type Arr, type Geometry, type Mix, type Stream, type StreamIn, type Unknown } from '../calc/hx.ts';
import { HX_DEFAULT_UNITS, HX_UNITS, type HxCat } from '../calc/hx-units.ts';
import { atPT, saturated } from '../calc/steam.ts';
import { always, builder, is, type Choices, type Given, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';

export const HX_CAT: Record<string, HxCat> = {
  tinh: 'temp', tinc: 'temp', touth: 'temp', toutc: 'temp', mh: 'mflow', mc: 'mflow', cph: 'cp', cpc: 'cp', lamh: 'lam', lamc: 'lam',
  u: 'htc', uc: 'htc', rfh: 'foul', rfc: 'foul', area: 'area', od: 'dia', wall: 'dia', len: 'len', rho: 'rho',
};
const T_1ATM = 373.124;   // K, IF97 saturation temperature at 101.325 kPa
/** cp of liquid water, J/(kg·K), at T (K): 1 atm below 100 °C, saturated liquid above. */
function waterCp(T: number): number {
  try { return 1000 * (T <= T_1ATM ? atPT(101325, T).props.cp : saturated('T', T).water.cp); } catch { return NaN; }
}
/** latent heat of steam, J/kg, at T (K) */
function steamLam(T: number): number {
  try { const s = saturated('T', T); return 1000 * (s.steam.h - s.water.h); } catch { return NaN; }
}

export interface HxState {
  mode: 'size' | 'rate'; solve: Unknown;
  /** condensing hot stream, boiling cold stream */
  latH: boolean; latC: boolean;
  /** 'typed' or 'if97' (water / steam) */
  propH: string; propC: string;
  arr: Arr; mix: Mix; umode: 'service' | 'clean'; tside: 'h' | 'c';
}
const UNKNOWN: Record<Unknown, string> = { tih: 'tinh', th: 'touth', mh: 'mh', tic: 'tinc', tc: 'toutc', mc: 'mc' };
/** Stream fields that are calculated in this state. */
export function hxCalculated({ mode, solve, latH, latC }: HxState): Set<string> {
  const comp = new Set<string>();
  if (mode === 'size') comp.add(UNKNOWN[solve]);
  else { comp.add('touth'); comp.add('toutc'); if (latH) comp.add('mh'); if (latC) comp.add('mc'); }
  if (latH) comp.add('touth'); if (latC) comp.add('toutc');
  return comp;
}

export interface HxRunInput { st: HxState; /** tube passes were typed; otherwise 2 for shell and tube, 1 for the others */ passesTyped: boolean; units: Record<HxCat, string>; values: Values }
export interface HxRun extends RunResult {
  warn3: string[]; warn5: string[];
  balanceOk: boolean; hot: Stream; cold: Stream; q: number;
  /** temperatures are possible with this arrangement */
  thermOk: boolean;
  /** SI, for switching to rating or to a service coefficient */
  areaD: number; Ud: number;
  /** outside / inside tube diameter; NaN without tube dimensions */
  dRatio: number;
}

export function runHx({ st, passesTyped, units, values }: HxRunInput): HxRun {
  const v = { ...values }, s = sheet(HX_UNITS, units, HX_CAT, v), { read, show } = s;
  const { mode, solve, latH, latC } = st, usesF = st.arr === 'shell' || st.arr === 'cross', comp = hxCalculated(st);
  const pos = (x: number) => x > 0;
  const rd = (k: string) => (comp.has(k) ? NaN : read(k, pos));
  const tinh = rd('tinh'), tinc = rd('tinc');
  const hot: StreamIn = { latent: latH, tin: tinh, tout: latH ? tinh : rd('touth'), m: rd('mh'), cp: NaN, lam: NaN };
  const cold: StreamIn = { latent: latC, tin: tinc, tout: latC ? tinc : rd('toutc'), m: rd('mc'), cp: NaN, lam: NaN };
  if (st.propH !== 'if97') { hot.cp = latH ? NaN : read('cph', pos); hot.lam = latH ? read('lamh', pos) : NaN; }
  if (st.propC !== 'if97') { cold.cp = latC ? NaN : read('cpc', pos); cold.lam = latC ? read('lamc', pos) : NaN; }

  // tube dimensions (step 5), needed for the outside-area basis of U
  const d = read('od', pos), wall = read('wall', (x) => x > 0 && x < d / 2), L = read('len', pos);
  const dRatio = Number.isFinite(d) && Number.isFinite(wall) ? d / (d - 2 * wall) : NaN;
  let Ud: number;
  if (st.umode === 'service') Ud = read('u', pos);
  else {
    const rfh = read('rfh', (x) => x >= 0), rfc = read('rfc', (x) => x >= 0);
    const [rfo, rfi] = st.tside === 'h' ? [rfc, rfh] : [rfh, rfc], ratio = Number.isFinite(dRatio) ? dRatio : 1;
    Ud = designU(read('uc', pos), rfo, rfi, ratio);
    show('ud', Ud, 'htc'); show('dRatio', ratio); show('rfiO', rfi * ratio, 'foul');
  }
  const shells = st.arr === 'shell' ? read('shells', (x) => x >= 1 && x <= 12 && Number.isInteger(x), null) : 1;
  const g: Geometry = { arr: st.arr, shells, mix: st.mix };
  const margin = read('margin', (x) => x >= 0 && x < 500, null) / 100, A = mode === 'rate' ? read('area', pos) : NaN;

  // calculation, with IAPWS-IF97 water/steam properties iterated on the mean temperature
  const calc = () => (mode === 'size' ? size(hot, cold, solve, g, Ud, margin) : rate(hot, cold, g, Ud, A));
  const setProps = (x: StreamIn, prop: string, tin: number, tout: number) => {
    if (prop !== 'if97') return;
    if (x.latent) x.lam = steamLam(tin);
    else x.cp = waterCp([tin, tout].every(Number.isFinite) ? (tin + tout) / 2 : Number.isFinite(tin) ? tin : tout);
  };
  setProps(hot, st.propH, hot.tin, hot.tout); setProps(cold, st.propC, cold.tin, cold.tout);
  let r = calc();
  for (let i = 0; i < 6 && (st.propH === 'if97' || st.propC === 'if97'); i++) {
    setProps(hot, st.propH, r.hot.tin, r.hot.tout); setProps(cold, st.propC, r.cold.tin, r.cold.tout); r = calc();
  }
  if (st.propH === 'if97') s.fill(latH ? 'lamh' : 'cph', latH ? hot.lam : hot.cp);
  if (st.propC === 'if97') s.fill(latC ? 'lamc' : 'cpc', latC ? cold.lam : cold.cp);

  const th = r.th, balanceOk = [r.hot.tin, r.hot.tout, r.hot.m, r.cold.tin, r.cold.tout, r.cold.m, th.q].every(Number.isFinite) && !r.error;
  for (const [k, x] of [['tinh', r.hot.tin], ['tinc', r.cold.tin], ['touth', r.hot.tout], ['toutc', r.cold.tout], ['mh', r.hot.m], ['mc', r.cold.m]] as const) if (comp.has(k)) s.fill(k, balanceOk ? x : NaN);
  show('Ch', balanceOk && !latH ? r.hot.C : undefined); show('Cc', balanceOk && !latC ? r.cold.C : undefined);
  show('q', balanceOk ? th.q : undefined, 'power');

  const thermOk = balanceOk && !th.infeasible;
  show('dt1', balanceOk ? th.dt1 : undefined, 'dt'); show('dt2', balanceOk ? th.dt2 : undefined, 'dt');
  show('lmtd', thermOk ? th.lmtd : undefined, 'dt'); show('R', balanceOk && usesF ? th.R : undefined); show('P', balanceOk && usesF ? th.P : undefined);
  show('F', thermOk ? th.F : undefined); show('dtm', thermOk ? th.dtm : undefined, 'dt');
  const nMin = balanceOk && st.arr === 'shell' ? shellsNeeded(r.hot, r.cold, th.q) : NaN;
  show('nShell', nMin);

  // step 5
  let areaD = NaN;
  if (mode === 'size') {
    const z = r as ReturnType<typeof size>, ok = thermOk && Number.isFinite(z.area) && z.area > 0;
    show('areaReq', ok ? z.area : undefined, 'area');
    areaD = ok ? z.areaD : NaN;
    show('areaD', areaD, 'area');
  } else {
    areaD = A;
    const rr = r as ReturnType<typeof rate>;
    show('ntu', balanceOk ? rr.ntu : undefined); show('eps', balanceOk ? rr.eps : undefined);
  }
  if (!passesTyped) { v.passes = st.arr === 'shell' ? 2 : 1; s.filled.passes = v.passes; }
  const np = read('passes', (x) => x >= 1 && x <= 16 && Number.isInteger(x), null), rho = read('rho', pos);
  const tb = Number.isFinite(areaD) && areaD > 0 ? tubes(areaD, shells, d, wall, L, np, st.tside === 'h' ? r.hot.m : r.cold.m, rho) : undefined;
  show('nTubes', tb?.perShell); show('nTot', tb && shells > 1 ? tb.total : tb?.perShell); show('perPass', tb ? tb.perPass : undefined);
  show('vel', tb && balanceOk ? tb.v : undefined, 'vel');

  const w3: string[] = [], w5: string[] = [];
  const allIn = [r.hot.tin, r.cold.tin].every(Number.isFinite) || [r.hot.tout, r.cold.tout].every(Number.isFinite);
  if (r.error && allIn) w3.push(r.error);
  else if (balanceOk) {
    if (th.infeasible) {
      w3.push(st.arr === 'shell'
        ? `These temperatures cannot be reached with ${shells} shell pass${shells > 1 ? 'es' : ''}${Number.isFinite(nMin) ? `: use at least ${nMin} shells in series for F ≥ 0.8` : ''} (temperature cross).`
        : st.arr === 'co' ? 'Co-current flow cannot reach these temperatures: the cold outlet must stay below the hot outlet. Use counter-current flow.'
          : 'These temperatures cannot be reached with this arrangement (one end has no temperature difference or a cross). Check the temperatures or use counter-current flow.');
    } else {
      if (usesF && th.F < 0.8) w3.push(`<i>F</i> = ${fmt(th.F)} is below 0.8: the arrangement is inefficient and sensitive to small deviations${st.arr === 'shell' && Number.isFinite(nMin) && nMin > shells ? `; use ${nMin} shell passes in series` : ''}.`);
      if (th.cross && !latH && !latC) w3.push('Temperature cross: the cold outlet is above the hot outlet. Possible in counter-current flow; in shell-and-tube units it needs several shells.');
      const approach = Math.min(th.dt1, th.dt2);
      if (approach < 5.6) w3.push(`Closest approach ${s.text(approach, 'dt')}: below about 10 °F (5.6 K) even refrigerants are uneconomic (Walas); expect a large area.`);
    }
    if (mode === 'rate') {
      if (latH && Number.isFinite(r.hot.m)) w3.push(`The hot stream condenses ${s.text(r.hot.m, 'mflow')}; more vapour than that stays uncondensed.`);
      if (latC && Number.isFinite(r.cold.m)) w3.push(`The cold stream evaporates ${s.text(r.cold.m, 'mflow')}.`);
    }
  }
  if (st.propH === 'if97' && latH && !(hot.lam > 0)) w3.push('Steam latent heat: the hot inlet must be between 0.01 °C and the critical temperature 373.9 °C.');
  if (st.propC === 'if97' && latC && !(cold.lam > 0)) w3.push('Steam latent heat: the cold inlet must be between 0.01 °C and the critical temperature 373.9 °C.');
  if (tb && balanceOk) {
    if (st.tside === 'h' ? latH : latC) w5.push('The tube-side stream changes phase: the velocity is for the density you type (vapour at the inlet, liquid at the outlet).');
    else if (tb.v < 0.9 && rho > 600) w5.push(`Tube-side velocity ${s.text(tb.v, 'vel')} is low for a liquid (water: at least 0.9–1.0 m/s against fouling, Perry): use more tube passes.`);
    if (st.arr !== 'shell' && np > 1) w5.push('More than one tube pass is not counter-current any more: choose "Shell and tube" in step 3 so that F is applied.');
  }
  if (s.bad) w5.push('Some inputs are invalid (red border).');
  return {
    outputs: s.outputs, invalid: s.invalid, filled: s.filled, warn3: w3, warn5: w5, warnings: [...w3, ...w5], balanceOk, thermOk, hot: r.hot, cold: r.cold, q: th.q, areaD, Ud, dRatio,
    notes: passesTyped ? [] : [`Tube passes per shell: ${v.passes}`],
  };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(HX_UNITS, HX_DEFAULT_UNITS);
const STREAM: [string, Unknown][] = [['tinh', 'tih'], ['touth', 'th'], ['mh', 'mh'], ['tinc', 'tic'], ['toutc', 'tc'], ['mc', 'mc']];
/** a condensing or boiling temperature does not follow from the heat balance */
const fixedT = (k: string, c: Choices) => (k === 'tinh' && c.latH === '1') || (k === 'tinc' && c.latC === '1');
/** stream values that are open in this state; sizing calculates exactly one of them */
const open = (g: Given, c: Choices) => STREAM.filter(([k]) => !g.has(k) && !(k === 'touth' && c.latH === '1') && !(k === 'toutc' && c.latC === '1') && !fixedT(k, c));
const boil = (c: Choices) => c.latC === '1', cond = (c: Choices) => c.latH === '1', rating = is('mode', 'rate'), clean = is('umode', 'clean');
const state = (c: Choices): HxState => ({ mode: c.mode as 'size', solve: c.solve as Unknown, latH: cond(c), latC: boil(c), propH: c.propH, propC: c.propC, arr: c.arr as Arr, mix: c.mix as Mix, umode: c.umode as 'clean', tside: c.tside as 'c' });
const stream = (name: string, key: string, label: string, group: string) => num(name, key, label, group, {
  limits: group === 'temp' ? 'above absolute zero' : 'above 0', when: (c) => !hxCalculated(state(c)).has(key), unused: 'this value is calculated; see which stream values belong to this case',
  required: (c, g) => rating(c) || fixedT(key, c) || open(g, c).length > 1,
});
export const hxSpec: ToolSpec = {
  slug: 'heat-exchanger', lists: HX_UNITS, defaults: HX_DEFAULT_UNITS, main: ['q'], none: 'The heat balance has no solution with these values: check temperatures, flows and heat capacities',
  about: 'Two-stream heat exchanger by LMTD with correction factor F (sizing) or by effectiveness-NTU (rating), with a tube count estimate and tube-side velocity. Sizing: heat balance, mean temperature difference and required area. Rating: outlet temperatures and duty of an exchanger of given area. The overall coefficient U is an input: it does not calculate film coefficients, pressure drops or the shell.',
  words: 'exchanger cooler heater condenser reboiler evaporator lmtd ntu shell tube double pipe duty area cooling heating fouling overall coefficient',
  hint: 'SIZING (no area given): of the six values Th-in, Th-out, Mh, Tc-in, Tc-out, Mc give all but ONE; the tool calculates that one from the heat balance. RATING (area given): give Th-in, Tc-in, Mh, Mc; the outlets are calculated. A condensing or boiling stream has no outlet temperature (it stays at its inlet temperature), and in rating also no flow. U: give either U-service (dirt included) or U-clean with Rf-hot and Rf-cold. cp is used for a sensible stream, lambda for a condensing or boiling one; neither when the fluid is water.',
  fields: [
    inferred('mode', (g) => (g.has('area') ? 'rate' : 'size')), inferred('umode', (g) => (g.has('u') ? 'service' : 'clean')),
    pick('hot', 'latH', 'Hot stream', [['0', 'Sensible (cools down)'], ['1', 'Condensing at constant temperature']], '0'), pick('cold', 'latC', 'Cold stream', [['0', 'Sensible (warms up)'], ['1', 'Boiling at constant temperature']], '0'),
    inferred('solve', (g, c) => { const o = open(g, c); return (o.find(([k]) => k === 'mh') ?? o[0] ?? ['', 'mh'])[1]; }),
    stream('Th-in', 'tinh', 'Hot inlet temperature', 'temp'), stream('Th-out', 'touth', 'Hot outlet temperature', 'temp'), stream('Mh', 'mh', 'Hot mass flow', 'mflow'),
    stream('Tc-in', 'tinc', 'Cold inlet temperature', 'temp'), stream('Tc-out', 'toutc', 'Cold outlet temperature', 'temp'), stream('Mc', 'mc', 'Cold mass flow', 'mflow'),
    pick('hot-fluid', 'propH', 'Hot stream properties', [['typed', 'Typed cp or latent heat'], ['if97', 'Water / steam (IAPWS-IF97)']], 'typed'), pick('cold-fluid', 'propC', 'Cold stream properties', [['typed', 'Typed cp or latent heat'], ['if97', 'Water / steam (IAPWS-IF97)']], 'typed'),
    num('cp-hot', 'cph', 'Specific heat, hot stream', 'cp', { when: (c) => !cond(c) && c.propH === 'typed', required: always, limits: 'above 0' }), num('cp-cold', 'cpc', 'Specific heat, cold stream', 'cp', { when: (c) => !boil(c) && c.propC === 'typed', required: always, limits: 'above 0' }),
    num('lambda-hot', 'lamh', 'Latent heat, condensing hot stream', 'lam', { when: (c) => cond(c) && c.propH === 'typed', required: always, limits: 'above 0' }), num('lambda-cold', 'lamc', 'Latent heat, boiling cold stream', 'lam', { when: (c) => boil(c) && c.propC === 'typed', required: always, limits: 'above 0' }),
    pick('arrangement', 'arr', 'Flow arrangement', [['counter', 'Counter-current'], ['co', 'Co-current'], ['shell', 'Shell and tube'], ['cross', 'Cross-flow']], 'counter', { required: always }),
    pick('mixing', 'mix', 'Mixing in cross-flow', [['none', 'Both unmixed'], ['hot', 'Hot mixed'], ['cold', 'Cold mixed']], 'none', { when: is('arr', 'cross'), required: always }),
    num('shells', 'shells', 'Shell passes in series, each with 2, 4 ... tube passes', '', { when: is('arr', 'shell'), default: '1', limits: 'whole number, 1 to 12' }),
    pick('tube-side', 'tside', 'Stream in the tubes', [['h', 'Hot stream'], ['c', 'Cold stream']], 'c'),
    num('U-service', 'u', 'Overall coefficient in service, dirt included', 'htc', { when: is('umode', 'service'), limits: 'above 0' }),
    num('U-clean', 'uc', 'Overall coefficient, clean, on the outside area (or give U-service)', 'htc', { when: clean, unused: 'give either U-service or U-clean with fouling', required: always, limits: 'above 0' }),
    num('Rf-hot', 'rfh', 'Fouling resistance, hot stream', 'foul', { when: clean, unused: 'U-service already includes fouling', required: always, limits: '0 or more' }), num('Rf-cold', 'rfc', 'Fouling resistance, cold stream', 'foul', { when: clean, unused: 'U-service already includes fouling', required: always, limits: '0 or more' }),
    num('margin', 'margin', 'Design margin on area (sizing)', '%', { when: is('mode', 'size'), default: '20', limits: '0 or more, below 500 %' }), num('area', 'area', 'Installed area; giving it means rating', 'area', { when: rating, limits: 'above 0' }),
    num('do', 'od', 'Tube outside diameter', 'dia', { default: '19.05 mm', limits: 'above 0' }), num('wall', 'wall', 'Tube wall thickness', 'dia', { default: '2.11 mm', limits: 'above 0, below half the diameter' }), num('tube-length', 'len', 'Tube length', 'len', { default: '6.096 m', limits: 'above 0' }),
    num('passes', 'passes', 'Tube passes per shell; left out = 2 for shell and tube, 1 for the others', '', { limits: 'whole number, 1 to 16' }), num('rho-tube', 'rho', 'Density of the tube-side fluid (for the tube velocity)', 'rho', { limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-Q', 'power', 'Heat duty'), outUnit('unit-dT', 'dt', 'Temperature differences'), outUnit('unit-area', 'area', 'Areas'), outUnit('unit-U', 'htc', 'Overall coefficient'), outUnit('unit-T', 'temp', 'Temperatures'), outUnit('unit-M', 'mflow', 'Mass flows'), outUnit('unit-velocity', 'vel', 'Tube velocity')],
  outputs: outs([
    ['q', 'Heat duty', 'power'], ['tinh', 'Hot inlet temperature', 'temp'], ['touth', 'Hot outlet temperature', 'temp'], ['mh', 'Hot mass flow', 'mflow'], ['tinc', 'Cold inlet temperature', 'temp'], ['toutc', 'Cold outlet temperature', 'temp'], ['mc', 'Cold mass flow', 'mflow'],
    ['cph', 'Specific heat, hot stream', 'cp'], ['cpc', 'Specific heat, cold stream', 'cp'], ['lamh', 'Latent heat, hot stream', 'lam'], ['lamc', 'Latent heat, cold stream', 'lam'],
    ['Ch', 'Heat capacity rate, hot stream', 'W/K'], ['Cc', 'Heat capacity rate, cold stream', 'W/K'],
    ['dt1', 'Temperature difference, hot end', 'dt'], ['dt2', 'Temperature difference, cold end', 'dt'], ['lmtd', 'Log-mean temperature difference', 'dt'], ['R', 'Capacity ratio R'], ['P', 'Thermal effectiveness P, cold side'], ['F', 'Correction factor F'],
    ['nShell', 'Shell passes needed for F ≥ 0.8'], ['dtm', 'Mean temperature difference', 'dt'],
    ['dRatio', 'Tube diameter ratio'], ['rfiO', 'Tube-side fouling referred to the outside area', 'foul'], ['ud', 'Design coefficient, outside area', 'htc'],
    ['areaReq', 'Required area', 'area'], ['areaD', 'Design area, with margin', 'area'], ['ntu', 'Number of transfer units'], ['eps', 'Effectiveness'],
    ['nTubes', 'Tubes per shell'], ['nTot', 'Tubes in all shells'], ['perPass', 'Tubes per pass'], ['vel', 'Tube-side velocity', 'vel'],
  ]),
  hide: (key, c) => key === 'F' && !['shell', 'cross'].includes(c.arr),
  run: (c, units, values) => runHx({ st: state(c), passesTyped: values.passes !== undefined, units: units as Record<HxCat, string>, values }),
};
