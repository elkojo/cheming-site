// Geometry: input checks and results of one shape, shared by the page (NativeCalc.astro) and the AI Connector.
import { geometry } from '../calc/geometry.ts';
import { evaluate, formatNumber, type Group } from '../calc/types.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import type { RunResult, Values } from './types.ts';

/** One group of inputs and outputs. Fields still empty: each result whose own inputs are filled is shown. */
export function runGroup(g: Group, typed: Values): RunResult {
  const v = Object.fromEntries(g.inputs.map((i) => [i.key, typed[i.key] ?? NaN])), empty = g.inputs.some((i) => typed[i.key] === undefined);
  const invalid = Object.fromEntries(g.inputs.map((i) => [i.key, typed[i.key] !== undefined && !(Number.isFinite(v[i.key]) && v[i.key] >= 0)]));
  if (!empty) return { outputs: evaluate(g, v), invalid, warnings: [] };
  const bad = Object.values(invalid).some(Boolean);
  return { outputs: Object.fromEntries(g.outputs.map((o) => { const x = bad ? NaN : o.calc(v); return [o.key, bad ? NaN : Number.isFinite(x) ? x : undefined]; })), invalid, warnings: [] };
}

// ── inputs and results for links and the AI Connector: one shape ──
/** names of the inputs; the prism's own ones get a longer name, because b and B would be the same in a link */
const NAMES: Record<string, string> = { B: 'base-area', P: 'base-perimeter' };
export const fieldKey = (k: string) => NAMES[k] ?? k;
const inKeys = [...new Set(geometry.flatMap((g) => g.inputs.map((i) => i.key)))];
const { num, pick } = builder({}, {}), outKeys = [...new Map(geometry.flatMap((g) => g.outputs.map((o) => [o.key, { key: o.key, label: o.label, unit: o.unit }])))];
export const geometrySpec: ToolSpec = {
  slug: 'geometry', lists: {}, defaults: {}, main: outKeys.map(([k]) => k), format: formatNumber,
  about: 'Areas, perimeters, volumes and surfaces of simple shapes: circle, sphere, cylinder, rectangle, rectangular solid, parallelogram, trapezoid, triangle, cone, square pyramid, prism. Not for vessels with dished heads or levels (drum).',
  words: 'area volume surface circumference perimeter circle sphere cylinder cone pyramid triangle rectangle box prism trapezoid parallelogram',
  hint: `Numbers without a unit: all lengths of a shape in the same unit u, chosen by the user; areas come out in u², volumes in u³. Say this unit with the result. Lengths in different units: convert them first with unit-conversion. Inputs per shape: ${geometry.map((g) => `${g.id}: ${g.inputs.map((i) => fieldKey(i.key)).join(', ')}`).join('; ')}.`,
  fields: [pick('shape', 'shape', 'Shape', geometry.map((g): [string, string] => [g.id, g.title]), 'circle', { required: always }),
    ...inKeys.map((k) => { const of = geometry.filter((g) => g.inputs.some((i) => i.key === k)); return num(fieldKey(k), fieldKey(k), [...new Set(of.map((g) => g.inputs.find((i) => i.key === k)!.label))].join(' or '), '', { when: is('shape', ...of.map((g) => g.id)), required: always, limits: '0 or more' }); })],
  outUnits: [], outputs: outKeys.map(([, o]) => o),
  run: (c, _, v) => { const g = geometry.find((x) => x.id === c.shape)!, r = runGroup(g, Object.fromEntries(g.inputs.map((i) => [i.key, v[fieldKey(i.key)]]))); return { ...r, invalid: Object.fromEntries(Object.entries(r.invalid).map(([k, x]) => [fieldKey(k), x])) }; },
};
