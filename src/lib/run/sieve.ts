// Sieve: where a particle ends up in a full stack, shared by the page (SieveCalc.astro) and the AI Connector.
import { LENGTH, lengthUnit, lookup, SIEVES, type Lookup } from '../calc/sieve.ts';
import { always, builder, type ToolSpec } from './spec.ts';
import type { RunResult, Typed } from './types.ts';

/** opening as text: "auto" = the standard designation (mm from 1 mm up, µm below) */
export const opening = (mm: number, unit: string) => {
  if (unit === 'auto') return mm >= 1 ? `${mm.toPrecision(3)} mm` : `${Math.round(mm * 1000)} µm`;
  if (unit === 'µm') return String(Math.round(mm * 1000));
  if (unit === 'mm') return mm.toPrecision(3);
  return (mm / 25.4).toPrecision(3);
};
const name = (i: number, unit: string) => {
  const s = SIEVES[i];
  return `${s.us} (${opening(s.mm, unit)}${unit === 'auto' ? '' : ` ${unit}`}${s.tyler ? `, Tyler ${s.tyler}` : ''})`;
};

/** d in `dUnit`; `unit` = how the openings are written */
export function runSieve(d: Typed, dUnit: string, unit: string): RunResult & { r?: Lookup } {
  const bad = d !== undefined && !(Number.isFinite(d) && d > 0);
  if (d === undefined || bad) return { outputs: { res: bad ? '—' : undefined }, invalid: { d: bad }, warnings: [] };
  const r = lookup(d * lengthUnit(dUnit).f);
  const res = [r.passes !== undefined ? `passes ${name(r.passes, unit)}` : 'larger than every opening', r.retained !== undefined ? `stays on ${name(r.retained, unit)}` : 'falls through to the pan'].join('; ');
  return { outputs: { res }, invalid: { d: false }, warnings: [], r };
}

// ── inputs and results for links and the AI Connector ──
const { num, pick } = builder({ d: LENGTH }, { d: 'µm' });
export const sieveSpec: ToolSpec = {
  slug: 'sieve', lists: { d: LENGTH }, defaults: { d: 'µm' }, main: ['res'],
  about: 'U.S. standard sieves (ASTM E11) with Tyler mesh equivalents: finds the sieve a particle size passes and the one it stays on. The page also has the whole table of openings. No sieve analysis or size distribution.',
  words: 'mesh sieve number opening particle size screen micron tyler astm e11 aperture',
  hint: `Openings of the sieves: ${SIEVES.map((s) => `${s.us} ${opening(s.mm, 'auto')}`).join(', ')}. To answer "what is the opening of mesh No. x", quote this list.`,
  fields: [num('d', 'd', 'Particle size', 'd', { required: always, limits: 'above 0' }), pick('openings', 'unit', 'Openings written in', [['auto', 'mm or µm'], ...LENGTH.map((u): [string, string] => [u.label, u.label])], 'auto')],
  outUnits: [], outputs: [{ key: 'res', label: 'In a full stack' }],
  run: (c, units, v) => runSieve(v.d, units.d, c.unit),
};
