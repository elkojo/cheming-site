// The three actions of the AI Connector: find a tool, list its inputs, run it. Used by the server (connector/) and the
// skill. No calculation here: results come from drum.ts, cv.ts and units.ts, the same code as the pages. Inputs go
// through the same strict reading as a filled-in link, so the link in the answer opens exactly what was calculated.
import { tools, type Tool } from '../../data/tools.ts';
import type { HeadId } from '../calc/drum.ts';
import { DRUM_DEFAULT_UNITS } from '../calc/drum-units.ts';
import { formatSig } from '../calc/units.ts';
import { CV_DEFAULT_UNITS, runCv } from './cv.ts';
import { runDrum } from './drum.ts';
import { buildLink, parseLink, type LinkInputs } from './link.ts';
import { SPECS, unitsOf, type SpecSlug, type ToolSpec } from './specs.ts';
import { fmt, typed, type Out } from './types.ts';
import { runUnits, unitSettings } from './units.ts';

const HOME = 'https://cheming.site';
export const RULES = [
  'Cheming.Site tools do the calculation; you only choose the tool, collect the inputs, run it and report. Never calculate, estimate or correct a result yourself, and never convert units yourself: the tools accept many units.',
  'Never invent or assume an input. If something is missing or unclear, ask the user. Pressures need gauge or absolute: ask if it is not stated.',
  'When you read inputs from a document or image, list them for the user to confirm before the run.',
  'Always pass on the warnings, the settings used by default, the basis and the link. The user can check the inputs there. Mention "Export to PDF" only if the result does.',
  'Give a verdict only as the tool states it. Put remarks of your own under "AI remarks, not calculated by Cheming.Site".',
  'By voice, say the result with its unit and any warning, and offer the link.',
];
export const INSTRUCTIONS = `Cheming.Site: engineering calculation tools for process engineers (${Object.keys(SPECS).join(', ')}). Use find_tools to choose a tool, get_tool_inputs for its inputs and units, run_tool to run it.\n${RULES.map((r) => `- ${r}`).join('\n')}`;

const tool = (slug: string): Tool => tools.find((t) => t.slug === slug)!;
const isConnected = (slug: string): slug is SpecSlug => Object.hasOwn(SPECS, slug);
const specOf = (slug: SpecSlug): ToolSpec => SPECS[slug];
const notConnected = (slug: string) => {
  const t = tools.find((x) => x.slug === slug);
  return t ? `"${t.name}" cannot be run from here yet. The user can use it at ${HOME}/${t.slug}/. Do not calculate it yourself.`
    : `There is no tool "${String(slug).slice(0, 40)}". Connected tools: ${Object.keys(SPECS).join(', ')}.`;
};

const SKIP = new Set('a an and are at by can do for from get give how i in into is it me my need of on or per please should that the this to want what which with you'.split(' '));
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SKIP.has(w));
/** same word, or one is the start of the other ("separate" / "separator" from 5 letters on) */
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

export function findTools(query: string): string {
  const words = [...new Set(wordsOf(query))];
  const scored = tools.map((t) => {
    const head = wordsOf(`${t.slug} ${t.tag} ${t.title} ${t.name} ${t.seoTitle ?? ''} ${isConnected(t.slug) ? specOf(t.slug).words : ''}`), body = wordsOf(`${t.description ?? ''} ${t.standard ?? ''}`);
    return { t, s: words.reduce((s, w) => s + (head.some((h) => alike(h, w)) ? 3 : body.some((b) => alike(b, w)) ? 1 : 0), 0) };
  }).sort((a, b) => b.s - a.s);
  const hits = scored.filter((x) => x.s > 0 && x.s >= scored[0].s / 2).slice(0, 5).map((x) => x.t);
  const line = (t: Tool) => `- ${t.slug}: ${t.name}. ${isConnected(t.slug) ? `Can be run here. ${specOf(t.slug).about}` : `Not connected yet, only on its page ${HOME}/${t.slug}/. ${t.description ?? ''}`}`;
  const list = hits.length ? hits : tools.filter((t) => isConnected(t.slug));
  return `${hits.length ? 'Tools that may fit:' : 'No tool matches these words. Tools that can be run here:'}\n${list.map(line).join('\n')}\nIf none fits, say so. Do not calculate the answer yourself.`;
}

export function toolInputs(slug: string): string {
  if (!isConnected(slug)) return notConnected(slug);
  const spec = specOf(slug), t = tool(slug);
  // a long unit list is written once, then "as p1"
  const seen = new Map<string, string>();
  const once = (list: string[], name: string) => { const l = list.join(', '), first = seen.get(l); if (first && list.length > 3) return `as ${first}`; seen.set(l, first ?? name); return l; };
  const lines = spec.fields.map((f) => {
    const need = f.required ? (f.when || slug === 'cv' && ['cfl', 'cxt'].includes(f.key) || f.key === 'datum' ? 'required if used' : 'required') : 'optional';
    if (f.kind === 'choice') return `- ${f.name} (${need}): ${f.label}. One of: ${f.options.map((o) => `${o.value} = ${o.label}`).join('; ')}`;
    const units = slug === 'unit-conversion' && f.key === 'value' ? 'a unit of the quantity, see below' : f.units ? once(f.units({}).filter((u) => !/column/.test(u)), f.name) : 'none, a pure number';
    return `- ${f.name} (${need}): ${f.label}${f.limits ? `, ${f.limits}` : ''}. Units: ${units}${f.default && !f.defaultWhen ? `. Default ${f.default}${f.unitOptional ? ' %' : ''}` : ''}`;
  });
  const uses = slug === 'cv' ? '\nUsed for liquid: rho, pv, pc. Used for gas: M, T1, Z, k. With valve = custom: FL for liquid, xT for gas.'
    : slug === 'drum' ? '\nlevels-from is used for a vertical drum only. Q is used with flows = one, Qin and Qout with flows = two. Without "flows", one is used.' : '';
  const extra = slug === 'unit-conversion' ? `\n- to (required): unit of the result\nUnits by quantity:\n${SPECS[slug].fields[0].kind === 'choice' ? SPECS[slug].fields[0].options.map((o) => `${o.value}: ${unitsOf({ quantity: o.value }).join(', ')}`).join('\n') : ''}` : '';
  const out = spec.outUnits.length ? `\nOptional units of the results:\n${spec.outUnits.map((o) => `- ${o.name}: ${o.label}, default ${o.default}. Units: ${once(o.units, o.name)}`).join('\n')}` : '';
  return `${t.name} (${slug})\n${spec.about}\nBasis: ${t.standard}\nInputs, as text with the unit, for example "2.5 m" or "8.3 bar (A)", decimal point, no thousands comma:\n${lines.join('\n')}${extra}${uses}${out}\nAsk the user for every required input you do not have.`;
}

export interface RunReply { ok: boolean; text: string }
interface Line { label: string; value: string }
const refuse = (slug: string, problems: string[], missing: string[]): RunReply => ({
  ok: false,
  text: [`No result from ${tool(slug).name}.`,
    ...(missing.length ? ['Missing, ask the user:', ...missing.map((m) => `- ${m}`)] : []),
    ...(problems.length ? ['To correct:', ...problems.map((p) => `- ${p}`)] : []),
    'Do not guess these values and do not calculate the result yourself.'].join('\n'),
});

/** Size of an existing valve, only from the tool's own numbers (limits approved by the owner 2026-12-23). */
export function valveVerdict(needed: number, rated: number, flowRatio: number, limit: number): string {
  if (flowRatio < 1) return 'Undersized: the fully open valve passes less than the required flow.';
  if (needed > limit / 100 * rated) return `Little margin: the required Cv is above ${fmt(limit)} % of the rated Cv.`;
  if (needed < 0.1 * rated) return 'Possibly oversized: the required Cv is below 10 % of the rated Cv.';
  return `Adequate: the required Cv is between 10 % and ${fmt(limit)} % of the rated Cv.`;
}

export function runTool(slug: string, inputs: Record<string, unknown>): RunReply {
  if (!isConnected(slug)) return { ok: false, text: notConnected(slug) };
  const spec = specOf(slug), t = tool(slug);
  const entries: Record<string, string> = {};
  for (const [k, v] of Object.entries(inputs)) if (v !== null && v !== undefined && String(v).trim() !== '') entries[k.trim()] = String(v).trim();
  const url = buildLink(slug, entries, HOME);
  const link: LinkInputs = parseLink(slug, new URL(url).hash) ?? parseLink(slug, '#=')!;

  // required inputs: reported by name; an input that was given but unclear is a problem, not missing
  const givenNames = new Set(Object.keys(entries).map((k) => k.toLowerCase()));
  const given = new Set(spec.fields.filter((f) => givenNames.has(f.name.toLowerCase())).map((f) => f.key));
  const missing = spec.fields.filter((f) => !given.has(f.key) && (!f.when || f.when(link.choices)) && f.required?.(link.choices, given))
    .map((f) => `${f.name}: ${f.label}`);
  if (slug === 'unit-conversion' && !givenNames.has('to')) missing.push('to: unit of the result');
  const problems = link.problems.filter((p) => !/: missing$/.test(p)).map((p) => p.replace('; left empty', ''));
  if (missing.length || problems.length) return refuse(slug, problems, missing);

  const values = Object.fromEntries(Object.entries(link.values).map(([k, v]) => [k, typed(v)]));
  // the tools take 101.325 kPa for gauge pressures; Unit Conversion has it as an input and names it itself
  if (slug === 'cv' && Object.values(link.units).some((u) => u.endsWith('(G)'))) link.defaults.push('Atmospheric pressure for the gauge pressures: 101.325 kPa');
  let results: Line[] = [], warnings: string[] = [], verdict = '';
  if (slug === 'unit-conversion') {
    const u = link.units, { settings } = unitSettings(values.patm, u.patm, values.rho), show = (x: number) => formatSig(x, 6, true);
    const r = runUnits({ quantity: link.choices.quantity, from: u.value, to: u.to, value: values.value, settings }, show);
    if (r.result === undefined || !Number.isFinite(r.result)) return refuse(slug, ['Value: outside the possible range (below absolute zero or vacuum), or a setting is wrong'], []);
    results = [{ label: `${entries[Object.keys(entries).find((k) => k.toLowerCase() === 'value')!]} =`, value: `${show(r.result)} ${u.to}` }, { label: 'Relation:', value: r.relation }];
  } else {
    const units = { ...(slug === 'drum' ? DRUM_DEFAULT_UNITS : CV_DEFAULT_UNITS), ...link.units } as Record<string, string>;
    const c = link.choices;
    const r = slug === 'drum'
      ? runDrum({ orient: c.orient as 'horizontal', datum: c.datum as 'tangent', head: c.head as HeadId, flow: c.flow as 'one', units: units as typeof DRUM_DEFAULT_UNITS, values })
      : runCv({ phase: c.phase as 'liquid', style: c.style, units: units as typeof CV_DEFAULT_UNITS, values });
    const wrong = spec.fields.filter((f) => r.invalid[f.key]).map((f) => `${f.name}: ${f.label} is outside the allowed range${f.kind === 'number' && f.limits ? ` (${f.limits})` : ''}`);
    if (wrong.length) return refuse(slug, [...wrong, ...r.warnings], []);
    if (slug === 'cv' && r.outputs.cv === undefined) return refuse(slug, ['pv: the vapour pressure must be below the critical pressure'], []);
    const own = slug === 'cv' && c.style === 'custom';
    const text = (v: Out) => (typeof v === 'number' ? fmt(v) : v);
    results = spec.outputs.filter((o) => r.outputs[o.key] !== undefined && !(own && ['fl', 'xt'].includes(o.key)))
      .filter((o) => !(slug === 'drum' && c.orient === 'vertical' && /^(hh|h|n|l|ll)-a$/.test(o.key)))   // same as the surface; the page hides it too
      .map((o) => ({ label: `${o.label}:`, value: [text(r.outputs[o.key]), o.unit ?? (o.group ? units[o.group] : '')].filter(Boolean).join(' ') }));
    warnings = r.warnings;
    if (slug === 'cv' && values.icv !== undefined) verdict = valveVerdict(r.outputs.cv as number, values.icv, r.outputs.wr as number, values.mf!);
  }
  const block = (title: string, items: string[]) => (items.length ? [title, ...items.map((i) => `- ${i}`)] : []);
  return { ok: true, text: [
    `${t.name}, calculated by Cheming.Site`,
    ...block('Inputs:', Object.entries(entries).map(([k, v]) => `${k} = ${v}`)),
    ...block('Not given, set by default (tell the user):', link.defaults),
    ...block('Results:', results.map((l) => `${l.label} ${l.value}`)),
    ...block('Warnings (always pass on):', warnings),
    ...(verdict ? [`Verdict on the given valve: ${verdict}`] : slug === 'cv' ? ['No verdict on an existing valve: its rated Cv was not given.'] : []),
    `Basis: ${t.standard}`,
    `Open in the tool to check the inputs${t.pdf ? ' and export to PDF' : ''}: ${url}`,
    'Check the results independently before use in design. No warranty.',
  ].join('\n') };
}
