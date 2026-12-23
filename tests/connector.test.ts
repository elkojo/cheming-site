// The AI Connector's three actions: right tool, no result without complete and clear inputs, the engine's numbers, the
// approved verdict limits, and a link that carries the same inputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTools, runTool, toolInputs } from '../src/lib/run/connector.ts';
import { parseLink } from '../src/lib/run/link.ts';
import { SPECS } from '../src/lib/run/specs.ts';
import { runCv, valveVerdict, CV_DEFAULT_UNITS } from '../src/lib/run/cv.ts';
import { runDrum } from '../src/lib/run/drum.ts';
import { tools } from '../src/data/tools.ts';

const first = (q: string) => /^- ([\w-]+):/m.exec(findTools(q))?.[1];
const drum = { orientation: 'horizontal', heads: 'ell21', D: '3 m', L: '12 m', HLL: '1.5 m', NLL: '1 m', LLL: '0.5 m', Q: '200 m3/h' };
const cv = { fluid: 'liquid', valve: 'custom', FL: '0.9', W: '9000 kg/h', p1: '41.16 bara', p2: '8.34 bara', rho: '980 kg/m3', pv: '0 bara', pc: '220.48 bara' };

test('finds the tool', () => {
  for (const [q, want] of [['size a drum for 10 minutes hold-up', 'drum'], ['convert meters to feet', 'unit-conversion'], ['control valve data sheet check', 'cv'], ['Cv of a valve', 'cv'], ['psi to bar', 'unit-conversion'], ['centrifugal pump power', 'pump'], ['steam table', 'steam'], ['flare stack height', 'flare-stack']]) assert.equal(first(q), want, q);
  assert.match(findTools('overflow'), /drainage-overflow: .*Cannot be run from here/);
  assert.match(findTools('zzz'), /No tool matches/);
});

test('inputs are listed for every connected tool, and only for those', () => {
  for (const s of Object.values(SPECS)) { const t = toolInputs(s.slug); for (const f of s.fields.filter((x) => x.name)) assert.ok(t.includes(`- ${f.name} (`) || t.includes(`- ${f.name}: `), `${s.slug} ${f.name}`); }
  for (const t of tools.filter((x) => !(x.slug in SPECS))) { assert.match(toolInputs(t.slug), /cannot be run from here/); assert.equal(runTool(t.slug, {}).ok, false); }
  for (const bad of ['constructor', '__proto__', '']) assert.equal(runTool(bad, {}).ok, false);
});

test('every result of the shared code has a label', () => {
  const d = runDrum({ orient: 'horizontal', datum: 'tangent', head: 'flat', flow: 'one', units: { len: 'm', vol: 'm³', area: 'm²', flow: 'm³/h', time: 'min' }, values: {} });
  const has = (slug: string, keys: string[]) => { for (const k of keys) assert.ok(SPECS[slug].outputs.some((o) => o.key === k), `${slug} ${k}`); };
  has('drum', Object.keys(d.outputs));
  for (const phase of ['liquid', 'gas'] as const) has('cv', Object.keys(runCv({ phase, style: 'globe-eq', units: CV_DEFAULT_UNITS, values: {} }).outputs));
});

test('drum: Zoho defaults', () => {
  const r = runTool('drum', drum);
  assert.ok(r.ok, r.text);
  assert.match(r.text, /Total volume: 91\.8916 m³/); assert.match(r.text, /Surge, NLL to HLL, time at the inflow, outlet blocked: 5\.80877 min/);
  assert.match(r.text, /set by default[^]*Flow rates: One rate/);
});

test('no result while an input is missing, unclear or wrong', () => {
  const no = (slug: string, inputs: Record<string, unknown>, why: RegExp) => { const r = runTool(slug, inputs); assert.equal(r.ok, false); assert.match(r.text, why); assert.doesNotMatch(r.text, /Results:/); };
  no('drum', {}, /Missing[^]*orientation[^]*heads[^]*D: [^]*L: /);
  no('drum', { ...drum, orientation: 'vertical' }, /levels-from/);
  no('drum', { ...drum, D: '3' }, /unit is missing/);
  no('drum', { ...drum, HLL: '3.5 m' }, /outside the drum \(0 to 3 m\)/);
  no('drum', { ...drum, colour: 'red' }, /unknown to this tool/);
  no('cv', { ...cv, p1: '41.16 bar' }, /gauge \(G\) or absolute/);
  no('cv', { ...cv, FL: undefined }, /FL: Liquid pressure recovery factor/);
  no('cv', { ...cv, fluid: 'gas' }, /not used/);
  no('cv', { ...cv, p2: '50 bara' }, /p2: .*below the upstream/);
  no('cv', { ...cv, pv: '230 bara', p2: '8 bara' }, /below the critical pressure/);
  no('unit-conversion', { quantity: 'length', value: '10 m' }, /to: unit of the result/);
  no('unit-conversion', { quantity: 'temp', value: '-300 C', to: 'F' }, /outside the possible range/);
});

test('cv: verdict limits approved by the owner', () => {
  assert.match(valveVerdict(10, 9.99, 0.999, 80), /^Undersized/);
  assert.match(valveVerdict(8.1, 10, 1.2, 80), /^Little margin/); assert.match(valveVerdict(8, 10, 1.25, 80), /^Adequate/);
  assert.match(valveVerdict(1, 10, 10, 80), /^Adequate/); assert.match(valveVerdict(0.99, 10, 10, 80), /^Possibly oversized/);
  const v = (Cv: string, more = {}) => /Verdict on the given valve: (\w+)/.exec(runTool('cv', { ...cv, Cv, ...more }).text)?.[1];
  assert.deepEqual([v('1.8'), v('2.2'), v('5'), v('50'), v('2.2', { limit: '90' })], ['Undersized', 'Little', 'Adequate', 'Possibly', 'Adequate']);
  assert.match(runTool('cv', cv).text, /No verdict on an existing valve/);
});

test('cv: gauge pressures name the atmosphere used', () => {
  assert.match(runTool('cv', { ...cv, p1: '40 barg', p2: '8 barg' }).text, /Atmospheric pressure for the gauge pressures: 101\.325 kPa/);
  assert.doesNotMatch(runTool('cv', cv).text, /Atmospheric/);
});

test('the link carries the same inputs and stays whole in Markdown', () => {
  const url = /https:\S+/.exec(runTool('cv', { ...cv, p1: '41.16 bar (A)' }).text)![0];
  assert.ok(!/[() ]/.test(url));
  const back = parseLink(SPECS.cv, new URL(url).hash)!;
  assert.deepEqual([back.values.p1, back.units.p1, back.values.cfl, back.problems], ['41.16', 'bar (A)', '0.9', []]);
});

test('export to PDF is offered only where the page has it', () => {
  assert.match(runTool('drum', drum).text, /export to PDF/);
  assert.doesNotMatch(runTool('unit-conversion', { quantity: 'length', value: '10 m', to: 'ft' }).text, /PDF/);
});
