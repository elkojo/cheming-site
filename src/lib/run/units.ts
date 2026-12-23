// Unit Conversion: input checks and results, shared by the page (UnitCalc.astro) and the AI Connector.
import { ATM_UNITS, convert, findUnit, relation, type Settings } from '../calc/units.ts';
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
