// Shared run code (src/lib/run): the checks, results and warnings used by both the tool pages and the AI Connector.
// The engines have their own tests; here: page defaults give the engine's numbers in the chosen units, missing inputs
// give no result and no error, wrong inputs are marked, and the warnings appear when they should.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runDrum, type DrumInput } from '../src/lib/run/drum.ts';
import { runCv, CV_DEFAULT_UNITS, CV_UNITS, type CvInput } from '../src/lib/run/cv.ts';
import { runUnits, unitSettings } from '../src/lib/run/units.ts';
import { typed } from '../src/lib/run/types.ts';
import { DRUM_DEFAULT_UNITS } from '../src/lib/calc/drum-units.ts';
import { DEFAULT_SETTINGS, formatSig } from '../src/lib/calc/units.ts';

const close = (got: unknown, want: number, rel = 1e-9, what = '') =>
  assert.ok(typeof got === 'number' && Math.abs(got - want) <= rel * Math.abs(want), `${what}: got ${got}, want ${want}`);
const marked = (r: { invalid: Record<string, boolean> }) => Object.keys(r.invalid).filter((k) => r.invalid[k]);

const drum = (over: Partial<DrumInput> = {}): DrumInput => ({
  orient: 'horizontal', datum: 'tangent', head: 'ell21', flow: 'one', units: { ...DRUM_DEFAULT_UNITS },
  values: { D: 3, L: 12, h: 1.5, n: 1, l: 0.5, q: 200 }, ...over });
const cv = (over: Partial<CvInput> = {}): CvInput => ({
  phase: 'liquid', style: 'globe-eq', units: { ...CV_DEFAULT_UNITS },
  values: { w: 9000, p1: 41.16, p2: 8.34, rho: 980, pv: 0, pc: 220.48, mf: 80 }, ...over });

test('typed: empty, number, not a number', () => {
  assert.equal(typed('  '), undefined);
  assert.equal(typed('2,5'), 2.5);
  assert.ok(Number.isNaN(typed('abc')));
});

test('drum: Zoho defaults, and the same drum in other units', () => {
  const r = runDrum(drum());
  close(r.outputs.vt, 91.8915851175012); close(r.outputs['h-v'], 45.9457925587265);
  close(r.outputs['h-n-t'], 348.52633110305 / 60); close(r.outputs['n-l-t'], 301.809124667217 / 60);
  assert.deepEqual([marked(r), r.warnings], [[], []]);
  const mm = runDrum(drum({ units: { ...DRUM_DEFAULT_UNITS, len: 'mm', vol: 'L' }, values: { D: 3000, L: 12000, h: 1500, n: 1000, l: 500, q: 200 } }));
  close(mm.outputs.vt, 91891.5851175012); close(mm.outputs['h-n-t'], r.outputs['h-n-t'] as number);
});

test('drum: missing, wrong and inconsistent inputs', () => {
  const none = runDrum(drum({ values: { L: 12, h: 1.5, q: 200 } }));
  assert.equal(none.outputs.vt, undefined); assert.equal(none.view, undefined); assert.deepEqual(marked(none), []);
  assert.deepEqual(marked(runDrum(drum({ values: { D: -3, L: NaN, q: 0 } }))), ['D', 'L', 'q']);
  const out = runDrum(drum({ values: { D: 3, L: 12, h: 3.5, n: 1, l: 1.2 } }));
  assert.deepEqual(marked(out), ['h']);
  assert.match(out.warnings[0], /HLL is outside the drum \(0 to 3 m\)/); assert.match(out.warnings[1], /NLL should be above LLL/);
  assert.equal(out.outputs['h-n-t'], undefined, 'no flow, no time');
});

test('drum: separate inflow and outflow', () => {
  const r = runDrum(drum({ flow: 'two', values: { D: 3, L: 12, h: 1.5, n: 1, l: 0.5, qin: 100, qout: 200 } }));
  close(r.outputs['h-n-t'], 2 * 348.52633110305 / 60); close(r.outputs['n-l-t'], 301.809124667217 / 60);
  assert.ok(!('q' in r.invalid), 'the single rate is not read');
});

test('cv: liquid defaults, installed valve and design limit', () => {
  const r = runCv(cv());
  assert.deepEqual([marked(r), r.outputs.reg], [[], 'Subcritical (not choked)']);
  close(r.outputs.kv, 0.865 * (r.outputs.cv as number)); assert.equal(r.suggestedCv, 2.41);
  // a valve of exactly the required Cv passes exactly the design flow
  const own = runCv(cv({ style: 'custom', values: { ...cv().values, cfl: 0.9, cxt: 0.7 } }));
  close(runCv(cv({ style: 'custom', values: { ...cv().values, cfl: 0.9, cxt: 0.7, icv: own.outputs.cv as number } })).outputs.wr, 1);
  assert.equal(own.outputs.size, undefined);
});

test('cv: units, flashing, wrong pressures, missing input', () => {
  const psi = runCv(cv({ units: { ...CV_DEFAULT_UNITS, p1: 'psi (A)' }, values: { ...cv().values, p1: 41.16 / 0.0689475729316836 } }));
  close(psi.outputs.cv, runCv(cv()).outputs.cv as number);
  assert.match(runCv(cv({ values: { ...cv().values, pv: 20 } })).warnings[0], /^Flashing/);
  const rev = runCv(cv({ values: { ...cv().values, p2: 50 } }));
  assert.deepEqual(marked(rev), ['p2']); assert.ok(Number.isNaN(rev.outputs.cv));
  const miss = runCv(cv({ values: { ...cv().values, rho: undefined } }));
  assert.deepEqual([marked(miss), miss.outputs.cv], [[], undefined]);
  for (const k in CV_UNITS) assert.ok(CV_UNITS[k as keyof typeof CV_UNITS].some((u) => u.label === CV_DEFAULT_UNITS[k as keyof typeof CV_UNITS]), k);
});

test('cv: gas', () => {
  const r = runCv(cv({ phase: 'gas', values: { w: 9000, p1: 41.16, p2: 8.34, mw: 18.02, t: 672, z: 0.942, k: 1.37, mf: 80 } }));
  assert.equal(r.outputs.reg, 'Choked (sonic at the vena contracta)'); assert.ok(!('rho' in r.invalid));
  assert.deepEqual(marked(runCv(cv({ phase: 'gas', values: { k: 1 } }))), ['k']);
});

test('units: conversion, limits and settings', () => {
  const f = (x: number) => formatSig(x);
  const base = { quantity: 'length', from: 'm', to: 'ft', settings: DEFAULT_SETTINGS };
  const r = runUnits({ ...base, value: 10 }, f);
  close(r.result, 10 / 0.3048); assert.equal(r.relation, '1 m = 3.28084 ft');
  assert.deepEqual([runUnits({ ...base, value: undefined }, f).result, runUnits({ ...base, value: NaN }, f).invalid], [undefined, true]);
  const cold = runUnits({ quantity: 'temp', from: '°C (Celsius)', to: 'K (Kelvin)', value: -300, settings: DEFAULT_SETTINGS }, f);
  assert.equal(cold.invalid, true);
  const s = unitSettings(-1, 'kPa (A)', undefined);
  assert.deepEqual(s.invalid, { patm: true, rho: false });
  const g = runUnits({ quantity: 'pressure', from: 'bar (G)', to: 'bar (A)', value: 1, settings: s.settings }, f);
  assert.deepEqual([Number.isNaN(g.result), g.invalid, g.relation], [true, false, '']);
});
