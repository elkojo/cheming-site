// Filled-in links: names, units as typed by people and AIs, and above all that nothing unclear is guessed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLink, matchUnit, parseLink } from '../src/lib/run/link.ts';
import { SPECS } from '../src/lib/run/specs.ts';
import { DEFAULT_SETTINGS, QUANTITIES } from '../src/lib/calc/units.ts';

const list = (q: string) => QUANTITIES.find((x) => x.id === q)!.units(DEFAULT_SETTINGS).map((u) => u.label);
const parse = (slug: string, e: Record<string, string>) => parseLink(SPECS[slug], new URL(buildLink(slug, e)).hash)!;

test('units as typed', () => {
  for (const [q, t, want] of [['vflow', 'm3/h', 'm³/h'], ['vflow', 'm^3/hr', 'm³/h'], ['vflow', 'US gal/min', 'US gal/min'], ['pressure', 'bara', 'bar (A)'], ['pressure', 'psig', 'psi (G)'],
    ['pressure', 'bar(a)', undefined], ['pressure', 'kPa (G)', 'kPa (G)'], ['pressure', 'kg/cm2(G)', 'kg/cm² (G)'], ['temp', 'C', '°C (Celsius)'], ['temp', 'degF', '°F (Fahrenheit)'], ['temp', 'K', 'K (Kelvin)'],
    ['mflow', 'lb/h', 'lbm/h'], ['density', 'kg/m3', 'kg/m³'], ['mass', 'oz', 'oz'], ['mass', 'tonne', undefined], ['mass', 't', 't (tonne)']] as const) {
    const got = matchUnit(t, list(q)).unit;
    if (t === 'bar(a)') assert.ok(got === undefined || got === 'bar (A)', t); else assert.equal(got, want, `${q} ${t}`);
  }
});

test('unclear units are refused', () => {
  assert.match(matchUnit('bar', list('pressure')).problem!, /gauge/);
  assert.match(matchUnit('MPa', list('pressure')).problem!, /gauge/);
  for (const [q, t] of [['pressure', 'mPa(A)'], ['pressure', 'mPaa'], ['vflow', 'gal/min'], ['vflow', 'gpm'], ['time', 'month'], ['length', 'furlong'], ['length', '']]) assert.equal(matchUnit(t, list(q)).unit, undefined, t);
});

test('every unit label finds itself, in every list', () => {
  for (const q of QUANTITIES) for (const l of list(q.id)) assert.equal(matchUnit(l, list(q.id)).unit, l);
});

test('drum: values, mixed length units, defaults named', () => {
  const r = parse('drum', { orientation: 'vertical', D: '2.5 m', L: '8 m', HLL: '6000 mm', Q: '50 m3/h', 'unit-volume': 'L' });
  assert.deepEqual(r.values, { D: '2.5', L: '8', h: '6', q: '50' });
  assert.deepEqual(r.units, { len: 'm', flow: 'm³/h', vol: 'L' });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.defaults, ['Levels measured from: Bottom tangent line', 'Heads: 2:1 semi-ellipsoidal', 'Flow rates: One rate (in = out)']);
});

test('cv: unclear pressure and wrong-phase inputs are left out and named', () => {
  const r = parse('cv', { fluid: 'gas', valve: 'custom', W: '9000 kg/h', p1: '41 bar', p2: '8.3 bara', rho: '980 kg/m3', M: '18.02', T1: '399 C', Z: '0.94', k: '1.37', xT: '0.7' });
  assert.deepEqual(r.values, { w: '9000', p2: '8.3', mw: '18.02', t: '399', z: '0.94', k: '1.37', cxt: '0.7', cfl: '0.9', mf: '80' });
  assert.equal(r.problems.length, 2);
  assert.match(r.problems.join('|'), /Upstream pressure: state gauge.*left empty.*Liquid density: not used|Liquid density/);
  assert.deepEqual(parse('cv', { fluid: 'liquid', valve: 'globe-lin' }).defaults, ['Design limit, share of rated Cv: 80 %']);
});

test('numbers: no commas, no missing units, no doubles, no unknown names', () => {
  const r = parseLink(SPECS.drum, '#D=2,500 mm&L=8&HLL=1.2.3 m&NLL=1 m&nll=2 m&foo=<b>x</b>')!;
  assert.deepEqual(r.values, { n: '1' });
  assert.equal(r.problems.length, 5);
  assert.ok(!r.problems.join().includes('<'), 'unknown text is not repeated');
  assert.equal(parseLink(SPECS.drum, '#dr-basis-h'), undefined); assert.equal(parseLink(SPECS.drum, ''), undefined);
});

test('unit conversion', () => {
  const r = parse('unit-conversion', { quantity: 'length', value: '10 m', to: 'ft' });
  assert.deepEqual([r.values.value, r.units.value, r.units.to, r.problems], ['10', 'm', 'ft', []]);
  assert.deepEqual([r.values.patm, r.units.patm, r.values.rho, r.defaults], ['101.325', 'kPa (A)', '1000', []]);
  assert.equal(parse('unit-conversion', { quantity: 'pressure', value: '1 bar(G)', to: 'bara' }).defaults.length, 2);
  assert.match(parse('unit-conversion', { value: '10 m', to: 'ft' }).problems.join('|'), /Quantity: missing/);
  assert.match(parse('unit-conversion', { quantity: 'length', value: '10 m' }).problems.join('|'), /Unit of the result: missing/);
});

test('names are unique per tool, whatever the capitals', () => {
  for (const s of Object.values(SPECS)) { const n = [...s.fields, ...s.outUnits].map((f) => f.name.toLowerCase()).filter(Boolean); assert.equal(new Set(n).size, n.length, s.slug); }
});
