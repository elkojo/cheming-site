// What each connected tool accepts: names, units and options of its inputs. Read by the filled-in links (link.ts) and,
// later, by the AI Connector and the skill. The checks themselves are in drum.ts, cv.ts and units.ts.
import { HEADS } from '../calc/drum.ts';
import { DRUM_UNITS, DRUM_DEFAULT_UNITS, type DrumCat } from '../calc/drum-units.ts';
import { STYLES } from '../calc/cv.ts';
import { ATM_UNITS, DEFAULT_SETTINGS, QUANTITIES } from '../calc/units.ts';
import { CV_DEFAULT_UNITS, CV_UNITS, type CvUnitKey } from './cv.ts';
import { DRUM_LEVELS, DRUM_PAIRS } from './drum.ts';

export type Choices = Record<string, string>;
interface Base {
  name: string; key: string; label: string;
  /** only read when this holds */
  when?: (c: Choices) => boolean;
  /** the AI must have it before a run (`given` = keys of all inputs given); the page itself just stays empty */
  required?: (c: Choices, given: Set<string>) => boolean;
}
export interface Choice extends Base { kind: 'choice'; options: { value: string; label: string }[]; default: string }
export interface Num extends Base {
  kind: 'number';
  /** allowed units; none = a pure number */
  units?: (c: Choices) => string[];
  /** the unit may be left out (only one is possible) */
  unitOptional?: boolean;
  /** inputs with the same group share one unit on the page */
  unitGroup?: string;
  /** a stated setting used when the link does not give it, as shown on the page */
  default?: string;
  /** use the default only for these choices */
  defaultWhen?: (c: Choices) => boolean;
  /** allowed range, in words */
  limits?: string;
  /** name the default only when it matters for these choices */
  defaultMatters?: (c: Choices) => boolean;
}
/** Unit of a result, for units that no input sets. */
export interface OutUnit { name: string; group: string; label: string; units: string[]; default: string }
/** A result: `group` = its unit follows that unit group, `unit` = fixed unit. */
export interface OutSpec { key: string; label: string; group?: string; unit?: string }
export interface ToolSpec {
  slug: string;
  /** what the tool does and does not do, for the AI */
  about: string;
  /** other words people use for it, for the search */
  words: string;
  fields: (Choice | Num)[]; outUnits: OutUnit[]; outputs: OutSpec[];
}

const opt = (value: string, label: string) => ({ value, label });
const always = () => true;
const labels = (l: { label: string }[]) => l.map((u) => u.label);

const len = (name: string, key: string, label: string): Num => ({ kind: 'number', name, key, label, units: () => labels(DRUM_UNITS.len), unitGroup: 'len' });
const flow = (name: string, key: string, label: string, mode: string): Num => ({ kind: 'number', name, key, label, units: () => labels(DRUM_UNITS.flow), unitGroup: 'flow', limits: 'above 0', when: (c) => c.flow === mode });
const drumOut = (name: string, group: DrumCat, label: string): OutUnit => ({ name, group, label, units: labels(DRUM_UNITS[group]), default: DRUM_DEFAULT_UNITS[group] });
const PAIR_NAMES: Record<string, string> = { 'hh-h': 'Alarm to trip, rising', 'h-n': 'Surge', 'n-l': 'Hold-up', 'h-l': 'Working volume (hold-up + surge)', 'l-ll': 'Alarm to trip, falling' };
const LEVEL_KEYS = ['hh', 'h', 'n', 'l', 'll'];
const drum: ToolSpec = {
  slug: 'drum',
  about: 'Calculates volumes, liquid areas and hold-up / surge times of a horizontal or vertical drum of GIVEN diameter and length. It does not choose a size: to size a drum, get the required times and flow from the user, run the tool with several trial sizes, and report which runs meet the times. Levels and flow are optional; times need levels and flow.',
  words: 'vessel tank separator accumulator reflux size sizing volume level holdup residence time horizontal vertical',
  fields: [
    { kind: 'choice', name: 'orientation', key: 'orient', label: 'Orientation', required: always, default: 'horizontal', options: [opt('horizontal', 'Horizontal'), opt('vertical', 'Vertical')] },
    { kind: 'choice', name: 'levels-from', key: 'datum', label: 'Levels measured from', default: 'tangent', required: (_, given) => LEVEL_KEYS.some((k) => given.has(k)), when: (c) => c.orient === 'vertical', options: [opt('tangent', 'Bottom tangent line'), opt('bottom', 'Bottom of head')] },
    { kind: 'choice', name: 'heads', key: 'head', label: 'Heads', required: always, default: 'ell21', options: HEADS.map((h) => opt(h.id, h.label)) },
    { kind: 'choice', name: 'flows', key: 'flow', label: 'Flow rates', default: 'one', options: [opt('one', 'One rate (in = out)'), opt('two', 'Inflow and outflow')] },
    { ...len('D', 'D', 'Inside diameter'), required: always, limits: 'above 0' }, { ...len('L', 'L', 'Length, tangent to tangent'), required: always, limits: '0 or more' },
    len('HHLL', 'hh', 'High-high liquid level'), len('HLL', 'h', 'High liquid level'), len('NLL', 'n', 'Normal liquid level'),
    len('LLL', 'l', 'Low liquid level'), len('LLLL', 'll', 'Low-low liquid level'),
    flow('Q', 'q', 'Draw-off / surge flow rate', 'one'), flow('Qin', 'qin', 'Inflow', 'two'), flow('Qout', 'qout', 'Outflow (draw-off)', 'two'),
  ],
  outUnits: [drumOut('unit-volume', 'vol', 'Volumes'), drumOut('unit-area', 'area', 'Areas'), drumOut('unit-time', 'time', 'Times')],
  outputs: [
    { key: 'ld', label: 'Slenderness L/D' }, { key: 'hd', label: 'Head depth', group: 'len' }, { key: 'ov', label: 'Overall length', group: 'len' },
    { key: 'vh', label: 'Volume of one head', group: 'vol' }, { key: 'vs', label: 'Volume of the shell', group: 'vol' }, { key: 'vt', label: 'Total volume', group: 'vol' },
    ...DRUM_LEVELS.flatMap(([k, ab]): OutSpec[] => [{ key: `${k}-v`, label: `Liquid volume up to ${ab}`, group: 'vol' }, { key: `${k}-a`, label: `Liquid cross section at ${ab}`, group: 'area' }, { key: `${k}-s`, label: `Liquid surface at ${ab}`, group: 'area' }]),
    { key: 'vap-h', label: 'Vapour space height above HLL', group: 'len' }, { key: 'vap-v', label: 'Vapour space volume above HLL', group: 'vol' },
    { key: 'vap-a', label: 'Vapour cross section above HLL', group: 'area' }, { key: 'vap-s', label: 'Vapour space area above HLL', group: 'area' },
    ...DRUM_PAIRS.flatMap(([a, b, basis]): OutSpec[] => {
      const ab = (k: string) => DRUM_LEVELS.find((l) => l[0] === k)![1], what = PAIR_NAMES[`${a}-${b}`];
      return [{ key: `${a}-${b}-v`, label: `${what}, ${ab(b)} to ${ab(a)}, volume`, group: 'vol' }, { key: `${a}-${b}-t`, label: `${what}, ${ab(b)} to ${ab(a)}, time at the ${basis === 'in' ? 'inflow, outlet blocked' : 'outflow, inflow lost'}`, group: 'time' }];
    }),
  ],
};

const liquid = (c: Choices) => c.phase === 'liquid', gas = (c: Choices) => c.phase === 'gas';
const custom = (c: Choices) => c.style === 'custom';
const must = (f: Num, limits: string): Num => ({ ...f, required: always, limits });
const cvNum = (name: string, key: string, label: string, when?: Num['when']): Num =>
  ({ kind: 'number', name, key, label, when, ...(key in CV_UNITS ? { units: () => labels(CV_UNITS[key as CvUnitKey]), unitGroup: key } : {}) });
const cvOut = (name: string, group: CvUnitKey, label: string): OutUnit => ({ name, group, label, units: labels(CV_UNITS[group]), default: CV_DEFAULT_UNITS[group] });
const cv: ToolSpec = {
  slug: 'cv',
  about: 'Calculates the required Cv / Kv of a control valve for liquid or gas, suggests a size from representative coefficients, and the flow through the fully open valve. With the rated Cv of an existing valve (input Cv) it also gives a verdict on its size. No correction for viscosity or for fittings (valve size = line size); no two-phase inlet, noise, actuator or material checks.',
  words: 'valve kv fcv lcv pcv tcv data sheet datasheet sizing size check choked cavitation flashing globe butterfly ball',
  fields: [
    { kind: 'choice', name: 'fluid', key: 'phase', label: 'Fluid', required: always, default: 'liquid', options: [opt('liquid', 'Liquid'), opt('gas', 'Gas or vapour')] },
    { kind: 'choice', name: 'valve', key: 'style', label: 'Valve style (custom = own FL and xT from the data sheet)', required: always, default: STYLES[0].id, options: [...STYLES.map((s) => opt(s.id, s.name)), opt('custom', 'Own FL and xT')] },
    must(cvNum('W', 'w', 'Mass flow'), 'above 0'), must(cvNum('p1', 'p1', 'Upstream pressure'), 'above 0 absolute'), must(cvNum('p2', 'p2', 'Downstream pressure'), 'below the upstream pressure'),
    must(cvNum('rho', 'rho', 'Liquid density', liquid), 'above 0'), must(cvNum('pv', 'pv', 'Vapour pressure', liquid), 'below the critical pressure'), must(cvNum('pc', 'pc', 'Critical pressure', liquid), 'above 0 absolute'),
    { ...must(cvNum('M', 'mw', 'Molar mass', gas), 'above 0'), units: () => ['kg/kmol', 'g/mol'], unitOptional: true },
    must(cvNum('T1', 't', 'Inlet temperature', gas), 'above absolute zero'), must(cvNum('Z', 'z', 'Compressibility factor', gas), 'above 0'), must(cvNum('k', 'k', 'Heat capacity ratio cp/cv', gas), 'between 1 and 2'),
    // the page wants both; the one that has no part in the result (xT for a liquid, FL for a gas) takes the page's example value
    { ...cvNum('FL', 'cfl', 'Liquid pressure recovery factor', custom), limits: 'above 0, up to 1', required: liquid, default: '0.9', defaultWhen: gas, defaultMatters: () => false },
    { ...cvNum('xT', 'cxt', 'Pressure drop ratio factor', custom), limits: 'above 0, up to 1', required: gas, default: '0.7', defaultWhen: liquid, defaultMatters: () => false },
    { ...cvNum('limit', 'mf', 'Design limit, share of rated Cv'), limits: 'above 0, up to 100 %', defaultMatters: (c) => !custom(c), units: () => ['%'], unitOptional: true, default: '80' },
    { ...cvNum('Cv', 'icv', 'Rated Cv of the installed valve'), limits: 'above 0' },
  ],
  outUnits: [cvOut('unit-Q', 'q', 'Volume flow'), cvOut('unit-V1', 'v1', 'Volume flow, upstream'), cvOut('unit-V2', 'v2', 'Volume flow, downstream'),
    cvOut('unit-Vstd', 'vs', 'Standard volume flow'), cvOut('unit-Wmax', 'wmax', 'Maximum flow, valve fully open')],
  outputs: [
    { key: 'cv', label: 'Required Cv' }, { key: 'kv', label: 'Required Kv', unit: 'm³/h' }, { key: 'reg', label: 'Flow regime' },
    { key: 'dp', label: 'Pressure drop', group: 'dp' }, { key: 'q', label: 'Volume flow', group: 'q' }, { key: 'v1', label: 'Volume flow, upstream', group: 'v1' },
    { key: 'v2', label: 'Volume flow, downstream', group: 'v2' }, { key: 'vs', label: 'Standard volume flow (101.325 kPa, 20 °C)', group: 'vs' },
    { key: 'ff', label: 'Liquid critical pressure ratio factor FF' }, { key: 'dpc', label: 'Choked pressure drop', group: 'dpc' },
    { key: 'x', label: 'Pressure drop ratio x' }, { key: 'xc', label: 'Choked pressure drop ratio Fk·xT' }, { key: 'y', label: 'Expansion factor Y' },
    { key: 'size', label: 'Suggested valve (representative coefficients)' }, { key: 'rcv', label: 'Rated Cv of the suggested valve' }, { key: 'frac', label: 'Share of its rated Cv used', unit: '%' },
    { key: 'fl', label: 'FL used' }, { key: 'xt', label: 'xT used' },
    { key: 'wmax', label: 'Maximum flow, valve fully open', group: 'wmax' }, { key: 'wr', label: 'Maximum flow / design flow' },
  ],
};

const unitsOf = (c: Choices) => labels(QUANTITIES.find((q) => q.id === c.quantity)!.units(DEFAULT_SETTINGS));
const usesSettings = (c: Choices) => c.quantity === 'pressure' || c.quantity === 'dpl';
/** Unit Conversion: one quantity, a value with its unit, and `to`, the unit wanted (read by link.ts as a unit). */
const units: ToolSpec = {
  slug: 'unit-conversion',
  about: 'Converts one value between two units of the same quantity. Besides the inputs below it needs "to", the unit of the result.',
  words: 'convert converter units meter meters metre metres feet foot inch inches mm psi bar pascal celsius fahrenheit kelvin pound pounds kg gallon gallons barrel litre liter btu calorie joule watt horsepower',
  fields: [
    { kind: 'choice', name: 'quantity', key: 'quantity', label: 'Quantity', required: always, default: '', options: QUANTITIES.map((q) => opt(q.id, q.name)) },
    { kind: 'number', name: 'value', key: 'value', label: 'Value', required: always, units: unitsOf, when: (c) => !!c.quantity },
    { kind: 'number', name: 'patm', key: 'patm', label: 'Atmospheric pressure', units: () => labels(ATM_UNITS), default: '101.325 kPa (A)', defaultMatters: usesSettings },
    { kind: 'number', name: 'rho', key: 'rho', label: 'Fluid density for column units', units: () => ['kg/m³'], default: '1000 kg/m³', defaultMatters: usesSettings },
  ],
  outUnits: [],
  outputs: [],
};

export const SPECS = { drum, cv, 'unit-conversion': units } satisfies Record<string, ToolSpec>;
export type SpecSlug = keyof typeof SPECS;
export { unitsOf };
