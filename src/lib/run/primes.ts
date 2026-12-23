// Prime Numbers: a fraction in lowest terms, shared by the page (PrimeCalc.astro) and the AI Connector.
import { factorize, factorsHtml, formatFactors, gcdHtml, simplify, summary, valid } from '../calc/primes.ts';
import { always, builder, type ToolSpec } from './spec.ts';
import type { RunResult, Typed } from './types.ts';

export const PRIMES_RANGE = 'Enter whole numbers from 1 to 1 000 000 000 000 (no decimals or signs).';
/** results as text; `html`: exponents as <sup>, otherwise as ² */
export function runPrimes(a: Typed, b: Typed, html: boolean): RunResult {
  const ok = (x: Typed): x is number => x !== undefined && valid(x), invalid = { a: a !== undefined && !ok(a), b: b !== undefined && !ok(b) };
  const f = (n: number) => (html ? factorsHtml(factorize(n)) : formatFactors(factorize(n)));
  // each prime factorisation shows as soon as its own input is filled
  const outputs: Record<string, string | undefined> = { fa: ok(a) ? f(a) : undefined, fb: ok(b) ? f(b) : undefined };
  const x = ok(a) && ok(b) ? simplify(a, b) : undefined;
  if (x) Object.assign(outputs, {
    a1: String(x.a1), b1: String(x.b1), n: String(x.n), r: String(x.r), b: String(b), n2: String(x.n), r1: String(x.r1), b2: String(x.b1),
    g: html ? gcdHtml(x.g) : f(x.g) === String(x.g) ? f(x.g) : `${x.g} = ${f(x.g)}`, nn: String(x.n), rr: String(x.r), sum: summary(a!, b!, x) });
  else if (invalid.a || invalid.b) {
    for (const k of ['a1', 'b1', 'n', 'r', 'b', 'n2', 'r1', 'b2', 'fa', 'fb', 'g', 'nn', 'rr']) outputs[k] ??= '—';
    outputs.sum = PRIMES_RANGE;
  }
  return { outputs, invalid, warnings: [] };
}

// ── inputs and results for links and the AI Connector ──
const { num, outs } = builder({}, {}), whole = { required: always, limits: 'whole number from 1 to 1000000000000' };
export const primesSpec: ToolSpec = {
  slug: 'prime-numbers', lists: {}, defaults: {}, main: ['a1'],
  about: 'Simplifies a fraction a/b to lowest terms and to a mixed number, with the prime factors of both numbers and their greatest common divisor. For the prime factors of one number take it as a and 1 as b.',
  words: 'prime factor factorization fraction simplify reduce lowest terms greatest common divisor gcd mixed number remainder',
  fields: [num('a', 'a', 'Numerator', '', whole), num('b', 'b', 'Denominator', '', whole)],
  outUnits: [], outputs: outs([['sum', 'Result'], ['fa', 'Prime factors of the numerator'], ['fb', 'Prime factors of the denominator'], ['g', 'Greatest common divisor'], ['nn', 'Whole-number part'], ['rr', 'Remainder']]),
  run: (_, __, v) => runPrimes(v.a, v.b, false),
};
