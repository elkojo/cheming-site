// Shared run code: one function per tool that takes the typed inputs, checks them, runs the calculation and returns
// the results with the warnings. The tool page and the AI Connector both call it, so they always give the same answer.
// No DOM here. Numbers go in and come out in the chosen units, unrounded; the caller formats them.
import { parseNumber } from '../calc/types.ts';
import { findUnit, formatSig, fromSI, toSI, type Unit } from '../calc/units.ts';

/** A typed input: a number, undefined = left empty, NaN = not a number. */
export type Typed = number | undefined;
export type Values = Record<string, Typed>;
export const typed = (text: string): Typed => (text.trim() === '' ? undefined : parseNumber(text));

/** A result: a number or text; undefined = nothing to show; NaN = no result because an input is invalid (shown as a dash). */
export type Out = number | string | undefined;

export interface RunResult {
  outputs: Record<string, Out>;
  /** every input that was read in this mode: true = invalid */
  invalid: Record<string, boolean>;
  /** may hold simple HTML (<i>, <sub>) */
  warnings: string[];
  /** input fields the tool fills in itself, e.g. the volume flow when the mass flow is typed; undefined = emptied, NaN = a dash */
  filled?: Record<string, number | undefined>;
  /** the warnings by step of the page (data-warn="1" ...) */
  by?: Record<string, string[]>;
  /** uncertainty of a result, as text ("± 0.3") */
  pm?: Record<string, string>;
  /** for the AI Connector only: what the tool set or chose by itself and the page shows in another way */
  notes?: string[];
  /** for the AI Connector only: results with labels of their own, in place of `outputs` */
  lines?: { label: string; value: string }[];
}

/** Warning text without its HTML; a bare "<" stays. */
export const plainText = (html: string) => html.replace(/<\/?[a-z][^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** Number format of the sizing tools: 6 significant digits, no thousands comma. */
export const fmt = (x: number) => formatSig(x, 6, false);
/** The same for an input field: ASCII minus. */
export const fmtIn = (x: number) => fmt(x).replace('\u2212', '-');
/** A number as it reads back from an input field the tool filled in. */
export const asShown = (x: number) => parseNumber(fmtIn(x));

/** Reads inputs and collects results. `cat` = unit group of each input key; `dash`: once an input is invalid, results without a value show a dash. */
export function sheet<C extends string>(lists: Record<C, Unit[]>, labels: Record<C, string>, cat: Partial<Record<string, C>>, values: Values, dash = false) {
  const outputs: Record<string, Out> = {}, invalid: Record<string, boolean> = {}, filled: Record<string, number | undefined> = {}, by: Record<string, string[]> = {};
  const unit = (c: C) => findUnit(lists[c], labels[c]);
  const s = {
    outputs, invalid, filled, by, unit,
    warn(step: string, text: string) { (by[step] ??= []).push(text); },
    /** the result so far; warnings in the order of the steps */
    result: () => ({ outputs, invalid, filled, by, warnings: Object.keys(by).sort().flatMap((k) => by[k]) }),
    /** an input that was read is invalid */
    bad: false,
    /** the input in SI; NaN when empty or invalid */
    read(k: string, ok: (x: number) => boolean, c: C | null = cat[k] ?? null): number {
      const v = values[k], x = v === undefined ? NaN : c ? toSI(unit(c), v) : v;
      invalid[k] = v !== undefined && !(Number.isFinite(x) && ok(x));
      if (invalid[k]) s.bad = true;
      return invalid[k] ? NaN : x;
    },
    none: () => (dash && s.bad ? NaN : undefined),
    say(k: string, v: string | undefined) { outputs[k] = v ?? s.none(); },
    /** marks an input that was read as invalid */
    wrong(k: string) { invalid[k] = true; s.bad = true; },
    /** a result, given in SI */
    show(k: string, v: number | undefined, c?: C, f = 1) { outputs[k] = v === undefined || !Number.isFinite(v) ? s.none() : c ? fromSI(unit(c), v) : v * f; },
    /** an input field the tool fills in, given in SI */
    fill(k: string, v: number, c: C | undefined = cat[k]) { filled[k] = Number.isFinite(v) ? (c ? fromSI(unit(c), v) : v) : undefined; },
    /** SI value as text in the chosen unit, for warnings */
    text(v: number, c: C) { return `${fmt(fromSI(unit(c), v))} ${unit(c).label}`; },
  };
  return s;
}
