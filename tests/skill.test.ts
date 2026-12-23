// The skill: same answers as the AI Connector, a new version date whenever its content changes, and a sound zip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildSkill } from '../skill/build.ts';
import { findTools, runTool, toolInputs } from '../src/lib/run/connector.ts';

const skill = await buildSkill();
const dir = mkdtempSync(join(tmpdir(), 'cheming-skill-'));
test.after(() => rmSync(dir, { recursive: true }));
for (const [f, text] of Object.entries(skill.files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), text); }
const cli = (...args: string[]) => execFileSync(process.execPath, [join(dir, 'cheming-site/scripts/cheming.js'), ...args], { encoding: 'utf8' });
const tail = `\nSkill version ${skill.recorded.version}. Newest version: https://cheming.site/ai-connector/\n`;
const run = (slug: string, inputs: Record<string, string>) => cli('run', slug, ...Object.entries(inputs).map(([k, v]) => `${k}=${v}`));

test('version date is current for this content', () => {
  assert.equal(skill.hash, skill.recorded.hash, 'the skill has changed: run "npm run skill:release" and commit skill/version.json');
  assert.match(skill.recorded.version, /^\d{4}-\d\d-\d\d$/);
});

test('same answers as the connector', () => {
  const drum = { orientation: 'vertical', 'levels-from': 'bottom', heads: 'korb', D: '2.5 m', L: '8 m', HLL: '6000 mm', NLL: '4 m', LLL: '2 m', Q: '50 m³/h' };
  const cv = { fluid: 'gas', valve: 'custom', xT: '0.7', W: '9000 kg/h', p1: '41 bar (G)', p2: '8 bar (G)', M: '18.02', T1: '399 °C', Z: '0.942', k: '1.37', Cv: '60' };
  for (const [slug, i] of [['drum', drum], ['cv', cv], ['unit-conversion', { quantity: 'length', value: '10 m', to: 'ft' }], ['drum', { D: '3' }], ['psv', {}]] as [string, Record<string, string>][]) assert.equal(run(slug, i), runTool(slug, i).text + tail, slug);
  assert.equal(cli('find', 'meters to feet'), findTools('meters to feet') + tail); assert.equal(cli('inputs', 'cv'), toolInputs('cv') + tail);
});

test('wrong use gives no result', () => {
  assert.match(cli('run', 'drum', 'D 3 m'), /^No result/); assert.match(cli('run', 'drum', 'D=3 m', 'D=4 m'), /given twice/); assert.match(cli(), /^Use:/);
});

test('limits of the AI apps: name, description, first line', () => {
  const md = skill.files['cheming-site/SKILL.md'], d = /^description: (.*)$/m.exec(md)![1];
  assert.ok(md.startsWith('---\nname: cheming-site\n')); assert.ok(d.length <= 1024 && !d.includes(': '));
});

test('zip: one folder at the top, content intact', () => {
  const f = join(dir, 's.zip'); writeFileSync(f, skill.zip);
  const py = 'import zipfile,sys,json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps({n: z.read(n).decode() for n in z.namelist()}))';
  assert.deepEqual(JSON.parse(execFileSync('python3', ['-I', '-c', py, f], { encoding: 'utf8' })), skill.files);
});
