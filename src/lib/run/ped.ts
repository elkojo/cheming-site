// PED: input checks, category and warnings, shared by the page (PedCalc.astro) and the AI Connector.
import { classify, DN_NPS, EXCEPTION, MODULES, MODULES_FOR, TABLE_TITLE, tableFor, type Cat, type Equip, type Group, type PedResult, type Phase } from '../calc/ped.ts';
import { DEFAULT_SETTINGS, findUnit, quantity, type Unit } from '../calc/units.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import { sheet, type RunResult, type Values } from './types.ts';

const pickUnits = (q: string, labels: string[]) => labels.map((l) => findUnit(quantity(q).units(DEFAULT_SETTINGS), l));
export type PedCat = 'p' | 'v';
export const PED_UNITS: Record<PedCat, Unit[]> = { p: pickUnits('pressure', ['bar (G)', 'kPa (G)', 'MPa (G)', 'psi (G)', 'kg/cm² (G)']), v: pickUnits('volume', ['L', 'm³', 'mL', 'US gal', 'UK gal', 'ft³']) };
export const PED_DEFAULT_UNITS: Record<PedCat, string> = { p: 'bar (G)', v: 'L' };
export const CAT_NAME: Record<Cat, string> = { out: 'Outside the directive', SEP: 'Sound engineering practice', I: 'Category I', II: 'Category II', III: 'Category III', IV: 'Category IV' };
export const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const usesV = (e: string) => e === 'vessel' || e === 'steam' || e === 'pressAcc', usesDN = (e: string) => e === 'piping' || e === 'pressAcc', usesFluid = (e: string) => e !== 'steam' && e !== 'safetyAcc';
const ACCESSORY = 'Safety accessories are category IV (Annex II point 2). Exception: one made for specific equipment may take that equipment\'s category; classify the equipment instead.';

export interface PedRunInput { equip: Equip; phase: Phase; group: Group; exc: boolean; units: Record<PedCat, string>; values: Values }
export interface PedRun extends RunResult {
  r?: PedResult; /** bar, L */ ps: number; v: number; dn: number;
  /** product with its symbol and unit */ product?: [string, number, string];
  /** Annex II table, NaN for accessories, and the question of its exception */ table: number; question?: string;
  /** how the category follows, HTML */ how: string[];
}
export function runPed({ equip, phase, group, exc, units, values }: PedRunInput): PedRun {
  const s = sheet(PED_UNITS, units, { ps: 'p', v: 'v' }, values), { read, warn } = s;
  const ps = (read('ps', (x) => (x - 101325) / 1e5 > -1) - 101325) / 1e5, v = usesV(equip) ? read('v', (x) => x * 1000 > 0) * 1000 : NaN, dn = usesDN(equip) ? read('dn', (x) => x > 0) : NaN;
  const product: PedRun['product'] = equip === 'vessel' || equip === 'steam' ? ['PS·V', ps * v, 'bar·L'] : equip === 'piping' ? ['PS·DN', ps * dn, 'bar'] : undefined;
  if (product) s.show('pv', product[1]);
  const table = equip === 'vessel' || equip === 'piping' || equip === 'steam' ? tableFor(equip, phase, group) : NaN, ex = EXCEPTION[table];
  const need = equip === 'safetyAcc' ? [] : equip === 'pressAcc' ? [ps, Number.isFinite(v) || Number.isFinite(dn) ? 1 : NaN] : [ps, usesV(equip) ? v : dn];
  const r = need.every(Number.isFinite) ? classify({ equip, phase, group, ps, v, dn, exception: exc }) : undefined;
  if (r) {
    if (table === 5 && exc) warn('1', 'Pressure cooker: its design must be assessed by a procedure equivalent to at least one category III module (Annex II, Table 5).');
    if (ex && exc && !r.exceptionApplied && table !== 5) warn('1', `The exception (${lc(ex.q)}) changes nothing here: it only applies to category ${table === 7 ? 'II' : table === 2 ? 'SEP, I or II' : 'I or II'}.`);
    if (phase === 'liquid' && group === 2 && equip === 'vessel' && r.cat === 'SEP') warn('1', 'Table 4 exception: assemblies generating warm water (up to 110 °C, manually fed with solid fuel, PS·V above 50 bar·L) need module B (design type) or H for some essential requirements (Article 4(2)).');
  }
  const how = !r ? [] : equip === 'safetyAcc' ? [ACCESSORY] : [...r.tables.map((t) => `Table ${t.table}: ${TABLE_TITLE[t.table]} → ${CAT_NAME[t.cat]}`),
    ...(r.exceptionApplied ? [`<b>Raised to ${CAT_NAME[r.cat]}</b> by the exception (Annex II): ${lc(EXCEPTION[r.tables[0].table]!.q)}.`] : [])];
  return { ...s.result(), r, ps, v, dn, product, table, question: ex && ex.q + '?', how };
}
export const modulesOf = (cat: Cat) => (cat === 'out' || cat === 'SEP' ? [] : MODULES_FOR[cat].map((k) => MODULES[k]));

// ── inputs and results for links and the AI Connector ──
const { num, pick } = builder(PED_UNITS, PED_DEFAULT_UNITS), fluid = (c: Record<string, string>) => usesFluid(c.equip), above = 'above 0';
export const pedSpec: ToolSpec = {
  slug: 'ped', lists: PED_UNITS, defaults: PED_DEFAULT_UNITS, main: ['cat'],
  about: 'Category of pressure equipment under the Pressure Equipment Directive 2014/68/EU (Annex II tables 1 to 9) and the conformity-assessment modules allowed: vessels, piping, steam generators, pressure and safety accessories. Not for assemblies, transportable equipment or simple pressure vessels.',
  words: 'pressure equipment directive ped category module conformity assessment ce marking notified body vessel piping annex 2014/68/EU sound engineering practice',
  hint: `The fluid group must come from the user: group 1 = dangerous (explosive, flammable, oxidising, toxic by CLP, or above its flash point), group 2 = all others incl. steam and water. "Liquid" only when its vapour pressure at the maximum temperature is at most 0.5 bar above atmospheric. A pressure accessory needs V, DN or both. The exception asks, by table: ${Object.entries(EXCEPTION).map(([t, e]) => `table ${t} (${lc(TABLE_TITLE[+t])}): ${lc(e!.q)}`).join('; ')}.`,
  fields: [
    pick('equipment', 'equip', 'Equipment', [['vessel', 'Vessel'], ['piping', 'Piping'], ['steam', 'Steam generator'], ['pressAcc', 'Pressure accessory'], ['safetyAcc', 'Safety accessory']], 'piping', { required: always }),
    pick('fluid', 'phase', 'Fluid', [['gas', 'Gas or vapour'], ['liquid', 'Liquid']], 'gas', { when: fluid, required: always }), pick('fluid-group', 'group', 'Fluid group', [['1', 'Group 1 (dangerous)'], ['2', 'Group 2 (all others)']], '2', { when: fluid, required: always }),
    num('PS', 'ps', 'Maximum allowable pressure, a gauge pressure', 'p', { when: (c) => c.equip !== 'safetyAcc', required: always, limits: 'above vacuum' }),
    num('V', 'v', 'Volume', 'v', { when: (c) => usesV(c.equip), required: (c, g) => c.equip !== 'pressAcc' || !g.has('dn'), limits: above }), num('DN', 'dn', 'Nominal size DN', '', { when: (c) => usesDN(c.equip), required: (c, g) => c.equip !== 'pressAcc' || !g.has('v'), limits: above }),
    pick('exception', 'exc', 'Exception of the table', [['no', 'No'], ['yes', 'Yes']], 'no', { when: (c) => is('equip', 'vessel', 'piping', 'steam')(c) && !!EXCEPTION[tableFor(c.equip as 'vessel', c.phase as Phase, +c.group as Group)] }),
  ],
  outUnits: [], outputs: [{ key: 'cat', label: 'Result' }, { key: 'how', label: 'Annex II' }, { key: 'pvs', label: 'Product of pressure and size' }, { key: 'nps', label: 'Nominal pipe size' }, { key: 'mods', label: 'Conformity assessment, one of these modules' }],
  run: (c, units, values) => {
    const x = runPed({ equip: c.equip as Equip, phase: c.phase as Phase, group: +c.group as Group, exc: c.exc === 'yes', units: units as Record<PedCat, string>, values }), cat = x.r?.cat, pv = x.outputs.pv, nps = DN_NPS.find(([d]) => d === x.dn);
    const more = cat === 'out' ? ': PS is at most 0.5 bar, the directive does not apply' : cat === 'SEP' ? ': below the limits of Article 4(1), no CE marking and no conformity-assessment module' : '';
    return { ...x, outputs: { ...x.outputs, cat: cat && CAT_NAME[cat] + more, how: x.how.join('; ') || undefined, pvs: typeof pv === 'number' ? `${x.product![0]} = ${Number(pv.toPrecision(6))} ${x.product![2]}` : undefined,
      nps: nps && `NPS ${nps[1]}`, mods: cat && modulesOf(cat).map((m) => `${m.id}: ${m.name} (notified body: ${lc(m.nb)})`).join('; ') } };
  },
};
