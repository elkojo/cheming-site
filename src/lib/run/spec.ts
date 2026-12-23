// What a connected tool accepts: names, units and options of its inputs, and the labels of its results. Read by the
// filled-in links (link.ts), the AI Connector and the skill. Each tool has its own spec beside its run function.
import type { Unit } from '../calc/units.ts';
import type { RunResult, Values } from './types.ts';

export type Choices = Record<string, string>;
export type Given = Set<string>;
interface Base {
  name: string; key: string; label: string;
  /** only read when this holds */
  when?: (c: Choices) => boolean;
  /** the AI must have it before a run (`given` = keys of all inputs given); the page itself just stays empty */
  required?: (c: Choices, given: Given) => boolean;
  /** why it is not used, when `when` does not hold */
  unused?: string;
}
export interface Choice extends Base {
  kind: 'choice'; options: { value: string; label: string }[]; default: string;
  /** options that depend on earlier choices, e.g. the schedules of a pipe size */
  optionsFor?: (c: Choices) => { value: string; label: string }[];
  /** a list too long to print (components): what may be typed, in words, and how it is found */
  open?: { say: string; find: (text: string) => { value?: string; problem?: string } };
  /** not an input: follows from which inputs are given (mass or volume flow, for example) */
  infer?: (given: Given, c: Choices) => string;
}
export interface Num extends Base {
  kind: 'number';
  /** allowed units; none = a pure number */
  units?: (c: Choices) => string[];
  /** the unit may be left out (only one is possible) */
  unitOptional?: boolean;
  /** inputs with the same group share one unit on the page */
  unitGroup?: string;
  /** a stated setting used when the link does not give it, as shown on the page */
  default?: string | ((c: Choices) => string);
  /** use the default only for these choices */
  defaultWhen?: (c: Choices) => boolean;
  /** allowed range, in words */
  limits?: string;
  /** name the default only when it matters for these choices */
  defaultMatters?: (c: Choices) => boolean;
}
/** Unit of a result, for units that no input sets. `also` = further unit groups that get the same unit. */
export interface OutUnit { name: string; group: string; also?: string[]; label: string; units: string[]; default: string }
/** A result: `group` = its unit follows that unit group, `unit` = fixed unit, or one that depends on the chosen units. */
export interface OutSpec { key: string; label: string; group?: string; unit?: string | ((units: Record<string, string>) => string) }
export interface ToolSpec {
  slug: string;
  /** what the tool does and does not do, for the AI */
  about: string;
  /** other words people use for it, for the search */
  words: string;
  /** which inputs belong together, in a sentence or two, for the AI */
  hint?: string;
  fields: (Choice | Num)[]; outUnits: OutUnit[]; outputs: OutSpec[];
  /** units and default unit per unit group */
  lists: Record<string, Unit[]>; defaults: Record<string, string>;
  /** Unit Conversion only: units allowed for `to` */
  to?: (c: Choices) => string[];
  /** gauge pressures are taken at 101.325 kPa (not said when the tool has the atmosphere as an input) */
  fixedAtm?: boolean;
  /** `given` = the inputs as text, by lower-case name */
  run: (c: Choices, units: Record<string, string>, values: Values, given: Record<string, string>) => RunResult;
  /** there is a result when one of these has a value */
  main: string[];
  /** said when there is none although all inputs are valid */
  none?: string;
  /** results the page does not show for these choices */
  hide?: (key: string, c: Choices, values: Values) => boolean;
  /** number format of the page when it is not 6 significant digits */
  format?: (x: number) => string;
  /** a last line of the tool, from its own numbers */
  verdict?: (r: RunResult, values: Values, c: Choices) => string;
}

export const opt = (value: string, label: string) => ({ value, label });
export const always = () => true;
export const labels = (l: { label: string }[]) => l.map((u) => u.label);
/** `when` for one choice: is('flow', 'one') */
export const is = (key: string, ...values: string[]) => (c: Choices) => values.includes(c[key]);

type Extra = Partial<Omit<Num, 'kind' | 'name' | 'key' | 'label'>>;
/** Shorthands for the fields and results of one tool, with its unit lists. */
export function builder(lists: Record<string, Unit[]>, defaults: Record<string, string>) {
  return {
    /** number with the units of a group ('' = pure number, '%' = percent, other text not in the lists = a fixed unit) */
    num: (name: string, key: string, label: string, group: string, extra: Extra = {}): Num => ({
      kind: 'number', name, key, label,
      ...(group === '' ? {} : lists[group] ? { units: () => labels(lists[group]), unitGroup: group } : { units: () => group.split('|'), unitOptional: true }),
      ...extra,
    }),
    pick: (name: string, key: string, label: string, options: [string, string][], def: string, extra: Partial<Choice> = {}): Choice =>
      ({ kind: 'choice', name, key, label, options: options.map(([v, l]) => opt(v, l)), default: def, ...extra }),
    /** a choice that follows from the inputs given */
    inferred: (key: string, infer: NonNullable<Choice['infer']>): Choice => ({ kind: 'choice', name: '', key, label: '', options: [], default: '', infer }),
    outUnit: (name: string, group: string, label: string, also?: string[]): OutUnit => ({ name, group, label, units: labels(lists[group]), default: defaults[group], ...(also ? { also } : {}) }),
    /** [key, label, unit group or fixed unit] */
    outs: (rows: [string, string, string?][]): OutSpec[] => rows.map(([key, label, u]) => ({ key, label, ...(u === undefined ? {} : lists[u] ? { group: u } : { unit: u }) })),
  };
}
