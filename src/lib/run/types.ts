// Shared run code: one function per tool that takes the typed inputs, checks them, runs the calculation and returns
// the results with the warnings. The tool page and the AI Connector both call it, so they always give the same answer.
// No DOM here. Numbers go in and come out in the chosen units, unrounded; the caller formats them.
import { parseNumber } from '../calc/types.ts';
import { formatSig } from '../calc/units.ts';

/** A typed input: a number, undefined = left empty, NaN = not a number. */
export type Typed = number | undefined;
export const typed = (text: string): Typed => (text.trim() === '' ? undefined : parseNumber(text));

/** A result: a number or text; undefined = nothing to show; NaN = no result because an input is invalid (shown as a dash). */
export type Out = number | string | undefined;

export interface RunResult {
  outputs: Record<string, Out>;
  /** every input that was read in this mode: true = invalid */
  invalid: Record<string, boolean>;
  warnings: string[];
}

/** Number format of the sizing tools: 6 significant digits, no thousands comma. */
export const fmt = (x: number) => formatSig(x, 6, false);
