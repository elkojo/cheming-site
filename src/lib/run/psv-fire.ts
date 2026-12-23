// PSV for a vessel in a fire, filled with liquid or with gas: input checks, results and warnings, shared by the pages (PsvFireCalc.astro) and the AI Connector.
import { HEADS, type HeadId } from '../calc/drum.ts';
import { API526, areaUnwetted, C_FIRE, capacityCritical, coefC_US, F_TABLE, fInsulation, FP_UNKNOWN, fPrime, gasT1, heatInput, IN2, loadUnwetted, pCritical, pickOrifice, size, TW_CS, wetted, type ValveType, type Vessel, type Wetted } from '../calc/psvl.ts';
import type { Mat526 } from '../calc/psvl-api526.ts';
import { PSVL_DEFAULT_UNITS, PSVL_UNITS, shortUnit, type PsvlCat } from '../calc/psvl-units.ts';
import { SAT_P_MAX, saturated } from '../calc/steam.ts';
import { fromSI } from '../calc/units.ts';
import { always, builder, is, type Choices, type ToolSpec } from './spec.ts';
import { fmt, sheet, type RunResult, type Values } from './types.ts';
import { BODY_OUTS, MATERIALS, valve526, VALVES, type Body526 } from './valve526.ts';

export const PSVL_CAT: Record<string, PsvlCat> = { D: 'len', L: 'len', El: 'len', lev: 'len', Hf: 'len', kins: 'k', tins: 'thk', pset: 'p', p2: 'p', lam: 'lat', T: 'temp', pn: 'p', Tn: 'temp', Tw: 'temp' };
const PATM = 101325, M_WATER = 18.015268;

export interface FireState {
  kind: Vessel['kind']; datum: Vessel['datum']; skirt: boolean; drain: keyof typeof C_FIRE;
  /** environmental factor: 'given' or from insulation ('insul') */
  fmode: string; /** 'water' or 'any' */ fluid: string; valve: ValveType; /** rupture disk: none, up, only */ disk: string; mat: Mat526;
  /** coefficient F′: 'calc' or 'unknown' */
  fp: string;
}
export interface FireRunInput { gas: boolean; st: FireState; head: HeadId; units: Record<PsvlCat, string>; values: Values }
export interface FireRun extends RunResult { view?: { v: Vessel; w: Wetted }; /** equation used */ eq?: string; /** index of the orifice */ orifice?: number; body: Body526 }

export function runPsvFire({ gas, st, head, units, values }: FireRunInput): FireRun {
  const s = sheet(PSVL_UNITS, units, PSVL_CAT, values), { read, show, warn } = s, pos = (x: number) => x > 0, any0 = (x: number) => x >= 0, factor = (x: number) => x > 0 && x <= 1;
  const sph = st.kind === 'sphere';
  // 1 vessel
  const D = read('D', pos), L = sph ? 0 : read('L', any0), El = read('El', () => true), lev = gas ? 0 : read('lev', () => true), Hf = read('Hf', any0);
  let w: Wetted | undefined, v: Vessel | undefined;
  if ([D, L, El, lev, Hf].every(Number.isFinite)) {
    v = { kind: st.kind, head, D, L, datum: st.datum, El, level: lev, Hf, skirt: st.skirt, gas };
    w = wetted(v);
    if (!gas && w.levelOutside) { s.wrong('lev'); warn('1', 'The liquid level is outside the vessel; counted up to the nearest end.'); }
    if (w.belowGrade) warn('1', 'Part of the vessel is below grade; that part is not counted.');
    if (w.limit === 'none') warn('1', gas ? 'No surface in the fire zone: the vessel is above the fire zone, no fire case from exposure.' : 'No wetted surface in the fire zone (the vessel is above the fire zone or empty): no fire relief load from wetted area. Consider the unwetted-wall case (PSV: Gas Filled Vessel).');
  }
  show('hd', w && !sph ? w.depth : undefined, 'len'); show('zw', w && w.limit !== 'none' ? w.zw : undefined, 'len');
  show('Ash', w && !sph ? w.shell : undefined, 'area'); show('Ahd', w && !sph ? w.bottom + w.top : undefined, 'area');
  show('A', w?.A, 'area'); show('At', w?.total, 'area');
  const lim = { level: 'the liquid level', fire: 'the fire-zone height', equator: 'the equator (maximum horizontal diameter)', none: '' };
  s.say('lim', !w || w.limit === 'none' ? undefined : w.A >= w.total * (1 - 1e-9) ? `The whole vessel is ${gas ? 'exposed' : 'wetted'}.` : `${gas ? 'Exposed' : 'Wetted'} area limited by ${gas ? 'the fire-zone height' : lim[w.limit]}.`);

  // relieving pressure
  const pStep = gas ? '2' : '3', pset = read('pset', pos), op = read('op', any0);
  const P1 = Number.isFinite(pset) && Number.isFinite(op) ? (pset - PATM) * (1 + op / 100) + PATM : NaN;
  if (Number.isFinite(pset) && pset <= PATM) { s.wrong('pset'); warn(pStep, 'Set pressure must be above atmospheric.'); }
  show('P1', P1 > PATM ? P1 : undefined, 'p');
  const P2 = read('p2', any0);
  const factors = () => {
    const Kd = read('Kd', factor), Kb = st.valve === 'bellows' ? read('Kb', factor) : 1, Kc = st.disk === 'up' ? read('Kc', factor) : 1;
    if (P2 >= P1) { s.wrong('p2'); warn('4', 'Back pressure must be below the relieving pressure.'); }
    return { Kd, Kb, Kc };
  };
  const pilot = () => { if (st.valve === 'pilot') warn('4', 'Pilot-operated valve: K<sub>b</sub> = 1 when the pilot vents to atmosphere; check the back pressure with the manufacturer.'); };
  let T = NaN, Areq: number | undefined, eq: string | undefined;
  if (gas) {
    const Pn = read('pn', pos), Tn = read('Tn', pos);
    if (Pn >= P1) warn('2', 'The normal operating pressure should be below the relieving pressure.');
    const T1 = P1 > PATM && Pn > 0 && Tn > 0 ? gasT1(P1, Pn, Tn) : NaN;
    show('T1', T1, 'temp'); T = T1;
    const M = read('M', pos), Z = read('Z', pos), k = read('kk', (x) => x > 0.5 && x < 3), Tw = read('Tw', pos);
    show('W8', w && [M, P1, Tw, T1].every(Number.isFinite) ? loadUnwetted(M, P1, w.A, Tw, T1) : NaN, 'mflow');
    if (Tw > 0 && T1 > 0 && Tw <= T1) warn('3', `At the relieving pressure the gas (<i>T</i><sub>1</sub> = ${fmt(fromSI(s.unit('temp'), T1))} ${shortUnit(units.temp)}) already reaches the maximum wall temperature: the equations do not apply and a relief valve alone does not protect the vessel. Consider depressuring, water spray or fireproofing (API RP 521 3.15.4); with the switch "Unknown: 0.045" in step 4 an area is still given.`);
    if (Tw > TW_CS + 0.5) warn('3', 'Wall temperature above 593 °C (1 100 °F), API\'s recommended maximum for usual carbon steel plate: make sure the material allows it.');
    // 4 sizing (API Eq. 5)
    const { Kd, Kb, Kc } = factors();
    const Fp = [k, Kd, Tw, T1].every(Number.isFinite) ? fPrime(k, Kd, Tw, T1) : NaN, Fpmin = st.fp === 'calc' ? read('Fpmin', any0) : NaN;
    const Fpu = st.fp === 'unknown' ? FP_UNKNOWN : Number.isFinite(Fp) && Number.isFinite(Fpmin) ? Math.max(Fp, Fpmin) : NaN;
    show('Fp', Fp); show('Fpu', Fpu); show('Cus', Number.isFinite(k) ? coefC_US(k) : undefined);
    const Pcf = P1 > PATM && Number.isFinite(k) ? pCritical(P1, k) : NaN;
    show('Pcf', Pcf, 'p'); s.say('regime', Number.isFinite(Pcf) && P2 >= 0 ? (P2 <= Pcf ? 'critical' : 'subcritical') : undefined);
    if (P2 > Pcf && P2 < P1) warn('4', 'Back pressure above the critical flow pressure: API Eq. 5 assumes critical flow; check the valve with the subcritical equations (PSV tool).');
    Areq = w && w.A > 0 && Number.isFinite(Fpu) && P1 > PATM && P2 >= 0 && P2 < P1 && [Kb, Kc].every(Number.isFinite) ? areaUnwetted(Fpu, w.A, P1, Kb, Kc) : undefined;
    show('Areq', Areq, 'orif');
    show('Wcap', Areq !== undefined && [k, Kd, M, Z].every(Number.isFinite) ? capacityCritical(Areq, k, Kd, P1, Kb, Kc, M, T1, Z) : undefined, 'mflow');
    pilot();
  } else {
    // 3 fluid
    const steam = st.fluid === 'water';
    let lam: number, M = NaN, Z = NaN, k = NaN;
    if (steam) {
      let sat: ReturnType<typeof saturated> | undefined;
      if (P1 > PATM) { try { sat = saturated('p', P1); } catch { warn('3', `Water: the relieving pressure is above the critical pressure (${fmt(fromSI(s.unit('p'), SAT_P_MAX))} ${shortUnit(units.p)}); no latent heat.`); } }
      lam = sat ? (sat.steam.h - sat.water.h) * 1000 : NaN; T = sat ? sat.T : NaN; M = M_WATER;
      s.fill('lam', lam); s.fill('T', T);
    } else { lam = read('lam', pos); T = read('T', pos); M = read('M', pos); Z = read('Z', pos); k = read('kk', (x) => x > 0.5 && x < 3); }
    if (lam > 0 && lam < 110e3) warn('3', 'Latent heat below 110 kJ/kg: close to the critical point the method is unreliable; GPSA suggests 110 kJ/kg as a conservative minimum when nothing better is known.');
    // 2 fire heat input
    let F: number;
    if (st.fmode === 'insul') {
      const kins = read('kins', pos), tins = read('tins', pos);
      F = Number.isFinite(kins) && Number.isFinite(tins) && Number.isFinite(T) ? fInsulation(kins, tins, T) : NaN;
      s.fill('F', F); show('Tf', T, 'temp');
      if (F < 0.026) warn('2', 'API limits the insulation credit to F = 0.026 (12 in / 300 mm of insulation); a lower F is used only when justified.');
      if (F > 1) warn('2', 'F above 1: the insulation gives no credit; use F = 1 (bare vessel).');
      if (Number.isFinite(F)) warn('2', 'Insulation credit only for fire-protection insulation (see the conditions under Table).');
    } else {
      show('Tf', undefined);
      F = read('F', any0);
      if (F > 1) warn('2', 'F above 1 (1 = bare vessel).');
    }
    const Q = w && Number.isFinite(F) ? heatInput(C_FIRE[st.drain], F, w.A) : NaN, W = Q >= 0 && lam > 0 ? Q / lam : NaN;
    show('Q', Q, 'power'); show('W', W, 'mflow');
    // 4 sizing
    const { Kd, Kb, Kc } = factors(), ready = W > 0 && P1 > PATM && P2 >= 0 && P2 < P1 && [Kd, Kb, Kc].every(Number.isFinite) && (steam || [T, M, Z, k].every(Number.isFinite));
    const r = ready ? size({ W, P1, P2, T, M, Z, k, steam, Kd, Kb, Kc, valve: st.valve }) : undefined;
    eq = r?.eq;
    show('Pcf', r && !steam ? r.Pcf : undefined, 'p'); s.say('regime', r ? (r.critical ? 'critical' : 'subcritical') : undefined);
    show('C', r?.C); show('F2', r?.F2); show('Kn', r?.Kn); show('Areq', r?.A, 'orif');
    if (r && steam && !r.critical) warn('4', 'Back pressure above half the relieving pressure (GPSA rule of thumb): subcritical flow, where the Napier equation does not apply. Use "Any" in step 3 with M, Z and k of steam.');
    if (r && st.valve === 'bellows' && !r.critical) warn('4', 'Balanced bellows below the critical pressure: K<sub>b</sub> from the manufacturer (API 520 curves are for set pressures of 350 kPa g and above).');
    pilot();
    Areq = r?.A;
  }
  // orifice and 5 valve body
  const p = Areq !== undefined && Areq > 0 ? pickOrifice(Areq) : undefined, o = p && API526[p.i], name = p && (p.n > 1 ? `${p.n} × ${o!.d}` : o!.d);
  s.say('orif', name); s.say('orif5', name); show('orifa', o && o.a * IN2, 'orif');
  if (p && p.n > 1) warn('4', `Required area above the largest API 526 orifice (T, 26 in²): ${p.n} valves with T orifices, or a larger non-API 526 valve; with several valves API allows staggered set pressures.`);
  const body = valve526(s, '5', { letter: o?.d, valve: st.valve, mat: st.mat, Ps: pset, T, Pb: P2 });
  return { ...s.result(), view: v && w ? { v, w } : undefined, eq, orifice: p?.i, body };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick, inferred, outUnit, outs } = builder(PSVL_UNITS, PSVL_DEFAULT_UNITS), need = { required: always, limits: 'above 0' };
const vert = is('kind', 'vertical'), drum = is('kind', 'horizontal', 'vertical'), any = is('fluid', 'any'), insul = is('fmode', 'insul'), factor = 'above 0, up to 1', above = 'above atmospheric';
const vessel = (gas: boolean): ToolSpec['fields'] => [
  pick('vessel', 'kind', 'Vessel', [['horizontal', 'Horizontal'], ['vertical', 'Vertical'], ['sphere', 'Sphere']], 'horizontal', { required: always }), pick('heads', 'head', 'Heads', HEADS.map((h): [string, string] => [h.id, h.label]), 'ell21', { when: drum }),
  pick('elevation-from', 'datum', gas ? 'Elevation from' : 'Elevation and level from', [['tangent', 'Bottom tangent line'], ['bottom', 'Bottom of head']], 'tangent', { when: vert }), pick('bottom-head', 'skirt', 'Bottom head', [['exposed', 'Exposed'], ['skirt', 'Inside a skirt']], 'exposed', { when: vert }),
  num('D', 'D', 'Inside diameter', 'len', need), num('L', 'L', 'Length, tangent to tangent', 'len', { when: drum, required: always, limits: '0 or more' }), num('elevation', 'El', 'Elevation above grade: vessel bottom, or as elevation-from for a vertical vessel', 'len', { required: always }),
  ...(gas ? [] : [num('level', 'lev', 'Liquid level during the fire, from the vessel bottom, or as elevation-from for a vertical vessel', 'len', { required: always, limits: 'within the vessel' })]),
  num('fire-zone', 'Hf', 'Fire-zone height above grade', 'len', { default: '7.62 m', limits: '0 or more' }),
];
const valveFields: ToolSpec['fields'] = [
  pick('valve', 'valve', 'Valve', VALVES, 'conventional'), pick('disk', 'disk', 'Rupture disk', [['none', 'None'], ['up', 'Upstream of the valve'], ['only', 'Disk only']], 'none'), pick('material', 'mat', 'Body material', MATERIALS, 'cs'),
  num('Kd', 'Kd', 'Coefficient of discharge; left out = 0.975, disk only 0.62', '', { default: (c) => (c.disk === 'only' ? '0.62' : '0.975'), limits: factor }),
  num('Kb', 'Kb', 'Back-pressure correction of the bellows valve', '', { when: is('valve', 'bellows'), default: '1', limits: factor }), num('Kc', 'Kc', 'Combination correction of the disk upstream', '', { when: is('disk', 'up'), default: '0.9', limits: factor }),
];
const setPressure = [num('Pset', 'pset', 'Set pressure', 'p', { required: always, limits: above }), num('overpressure', 'op', 'Allowable overpressure in a fire', '%', { default: '21', limits: '0 or more' }), num('Pb', 'p2', 'Back pressure', 'p', { required: always, limits: '0 or more absolute, below the relieving pressure' })];
const vesselOuts = (word: string) => outs([['hd', 'Head depth', 'len'], ['zw', `${word} up to, above grade`, 'len'], ['Ash', `${word} shell`, 'area'], ['Ahd', `${word} heads`, 'area'], ['A', `${word} area in the fire zone`, 'area'], ['At', 'Total surface of the vessel', 'area'], ['lim', 'Limit of the area']]);
const orifOuts = outs([['Areq', 'Required effective area', 'orif'], ['orif', 'API 526 orifice'], ['orifa', 'Area of this orifice', 'orif']]);
const outUnits = [outUnit('unit-area', 'orif', 'Valve areas'), outUnit('unit-surface', 'area', 'Vessel surfaces'), outUnit('unit-W', 'mflow', 'Relief load')];
const runSpec = (gas: boolean): ToolSpec['run'] => (c: Choices, units, values) =>
  runPsvFire({ gas, st: fireState(c), head: c.head as HeadId, units: units as Record<PsvlCat, string>, values });
export const fireState = (c: Choices): FireState => ({ fmode: 'given', fluid: 'any', fp: 'calc', drain: 'adequate', ...c, skirt: c.skirt === 'skirt' }) as unknown as FireState;
const common = { lists: PSVL_UNITS, defaults: PSVL_DEFAULT_UNITS, fixedAtm: true, main: ['Areq'] };

export const psvLiquidSpec: ToolSpec = {
  ...common, slug: 'psv-liquid-filled-vessel', none: 'No relief load from these inputs: check the wetted surface in the fire zone',
  about: 'Fire case of a vessel holding liquid: wetted area in the fire zone, heat input and relief load by API RP 521 (1997), required orifice by API 520 Part I, valve body by API 526. Boiling liquid, vapour relief. Not for vessels with gas only (psv-gas-filled-vessel) or other relief cases (psv).',
  words: 'fire case external fire wetted area heat absorbed relief load boiling liquid vessel drum sphere psv api 521 insulation environmental factor',
  hint: `The environmental factor F is 1 for a bare vessel; give k-ins and t-ins instead for fire-protection insulation. F of the tool's table: ${F_TABLE.map((x) => `${x.label} ${x.F}`).join('; ')}. For water the latent heat and temperature come from IAPWS-IF97; for any other liquid give latent heat, T, M, Z and k at the relieving pressure.`,
  fields: [inferred('fmode', (g) => (g.has('kins') || g.has('tins') ? 'insul' : 'given')), ...vessel(false),
    pick('drainage', 'drain', 'Drainage and firefighting', [['adequate', 'Adequate'], ['inadequate', 'Not adequate']], 'adequate', { required: always }), num('F', 'F', 'Environmental factor', '', { when: is('fmode', 'given'), unused: 'give either F or the insulation', default: '1', limits: '0 or more' }),
    num('k-ins', 'kins', 'Insulation conductivity at mean temperature', 'k', { when: insul, ...need }), num('t-ins', 'tins', 'Insulation thickness', 'thk', { when: insul, ...need }),
    ...setPressure, pick('liquid', 'fluid', 'Liquid', [['any', 'Any (type properties)'], ['water', 'Water']], 'any', { required: always }),
    num('latent-heat', 'lam', 'Latent heat of vaporization at the relieving pressure', 'lat', { when: any, ...need }), num('T', 'T', 'Relieving temperature', 'temp', { when: any, required: always, limits: 'above absolute zero' }), num('M', 'M', 'Molar mass of the vapour', 'kg/kmol|g/mol', { when: any, ...need }), num('Z', 'Z', 'Compressibility factor', '', { when: any, default: '1', limits: 'above 0' }), num('k', 'kk', 'Ratio of specific heats cp/cv', '', { when: any, required: always, limits: 'between 0.5 and 3' }), ...valveFields],
  outUnits: [...outUnits, outUnit('unit-Q', 'power', 'Heat absorbed')],
  outputs: [...vesselOuts('Wetted'), ...outs([['F', 'Environmental factor'], ['Q', 'Heat absorbed', 'power'], ['P1', 'Relieving pressure', 'p'], ['lam', 'Latent heat', 'lat'], ['T', 'Relieving temperature', 'temp'], ['W', 'Relief load', 'mflow'], ['Pcf', 'Critical flow pressure', 'p'], ['regime', 'Flow'], ['C', 'Coefficient C'], ['F2', 'Coefficient of subcritical flow'], ['Kn', 'Napier correction']]), ...orifOuts, ...BODY_OUTS],
  run: runSpec(false),
};
export const psvGasSpec: ToolSpec = {
  ...common, slug: 'psv-gas-filled-vessel', none: 'No area from these inputs: check the exposed surface in the fire zone and that the wall temperature is above the gas temperature at the relieving pressure',
  about: 'Fire case of a vessel holding only gas or vapour (unwetted wall): surface exposed in the fire zone, gas temperature at the relieving pressure, relief load and required orifice by API RP 521 (1997) and API 520 Part I, valve body by API 526. Not for vessels with liquid (psv-liquid-filled-vessel) or other relief cases (psv).',
  words: 'fire case external fire unwetted wall gas expansion vapour vessel drum sphere psv api 521 exposed area wall temperature',
  fields: [...vessel(true), ...setPressure, num('Pn', 'pn', 'Normal operating pressure', 'p', { required: always, limits: 'above 0 absolute, below the relieving pressure' }), num('Tn', 'Tn', 'Normal operating temperature', 'temp', { required: always, limits: 'above absolute zero' }),
    num('M', 'M', 'Molar mass of the gas', 'kg/kmol|g/mol', need), num('Z', 'Z', 'Compressibility factor', '', { default: '1', limits: 'above 0' }), num('k', 'kk', 'Ratio of specific heats cp/cv', '', { required: always, limits: 'between 0.5 and 3' }), num('Tw', 'Tw', 'Maximum wall temperature; API: 593 °C for carbon steel', 'temp', { default: '593.333 °C', limits: 'above absolute zero' }),
    pick('F-prime', 'fp', 'Coefficient F′', [['calc', 'From the wall temperature'], ['unknown', 'Unknown: 0.045']], 'calc'), num('F-prime-min', 'Fpmin', 'Minimum of F′ (API recommendation)', '', { when: is('fp', 'calc'), default: '0.01', limits: '0 or more' }), ...valveFields],
  outUnits,
  outputs: [...vesselOuts('Exposed'), ...outs([['P1', 'Relieving pressure', 'p'], ['T1', 'Gas temperature at the relieving pressure', 'temp'], ['W8', 'Relief load (gas heated by the fire)', 'mflow'], ['Pcf', 'Critical flow pressure', 'p'], ['regime', 'Flow'], ['Cus', 'Coefficient C (US units)'], ['Fp', 'F′ from the wall temperature'], ['Fpu', 'F′ used'], ['Wcap', 'Flow through the required area', 'mflow']]), ...orifOuts, ...BODY_OUTS],
  hide: (k, c) => k === 'Fp' && c.fp !== 'calc',
  run: runSpec(true),
};
