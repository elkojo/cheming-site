// Unit Conversion: input checks and results, shared by the page (UnitCalc.astro) and the AI Connector.
import { ATM_UNITS, convert, DEFAULT_SETTINGS, findUnit, formatSig, QUANTITIES, relation, type Settings } from '../calc/units.ts';
import { always, labels, opt, type Choices, type ToolSpec } from './spec.ts';
import type { Out, Typed } from './types.ts';

/** Settings from the typed atmospheric pressure and fluid density; NaN where missing or invalid. */
export function unitSettings(patm: Typed, patmUnit: string, rho: Typed): { settings: Settings; invalid: { patm: boolean; rho: boolean } } {
  const good = (x: Typed): x is number => x !== undefined && Number.isFinite(x) && x > 0;
  return {
    settings: { pAtm: good(patm) ? patm * findUnit(ATM_UNITS, patmUnit).f : NaN, rhoCol: good(rho) ? rho : NaN },
    invalid: { patm: patm !== undefined && !good(patm), rho: rho !== undefined && !good(rho) },
  };
}

export interface UnitsInput { quantity: string; from: string; to: string; value: Typed; settings: Settings }
export interface UnitsRun {
  /** undefined = empty input; NaN = no result (shown as a dash) */
  result: Out & (number | undefined);
  /** the value itself is wrong (not a number, or below absolute zero); not set when only a setting is missing */
  invalid: boolean;
  /** "1 m = 3.28084 ft"; empty when a setting is missing */
  relation: string;
}

export function runUnits({ quantity, from, to, value, settings }: UnitsInput, fmt: (x: number) => string): UnitsRun {
  const y = value === undefined ? undefined : convert(quantity, from, to, value, settings);
  const settingsMissing = !Number.isFinite(settings.pAtm) || !Number.isFinite(settings.rhoCol);
  const rel = relation(quantity, from, to, settings, fmt);
  return {
    result: y,
    invalid: y !== undefined && !Number.isFinite(y) && !(settingsMissing && Number.isFinite(value)),
    relation: /NaN|—/.test(rel) ? '' : rel,
  };
}

// ── inputs and results for links and the AI Connector ──
export const unitsOf = (c: Choices) => labels(QUANTITIES.find((q) => q.id === c.quantity)!.units(DEFAULT_SETTINGS));
const usesSettings = (c: Choices) => c.quantity === 'pressure' || c.quantity === 'dpl';
/** Unit Conversion: one quantity, a value with its unit, and `to`, the unit wanted (read by link.ts as a unit). */
export const unitsSpec: ToolSpec = {
  slug: 'unit-conversion', lists: {}, defaults: {}, main: ['value'], to: unitsOf,
  none: 'Value: outside the possible range (below absolute zero or vacuum), or a setting is wrong',
  run: (c, u, values, given) => {
    const { settings } = unitSettings(values.patm, u.patm, values.rho), show = (x: number) => formatSig(x, 6, true);
    const r = runUnits({ quantity: c.quantity, from: u.value, to: u.to, value: values.value, settings }, show);
    const ok = r.result !== undefined && Number.isFinite(r.result);
    return { outputs: { value: ok ? r.result : undefined }, invalid: {}, warnings: [], lines: ok ? [{ label: `${given.value} =`, value: `${show(r.result!)} ${u.to}` }, { label: 'Relation:', value: r.relation }] : [] };
  },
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
