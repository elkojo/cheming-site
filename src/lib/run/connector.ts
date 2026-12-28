// The three actions of the AI Connector: find a tool, list its inputs, run it. Used by the server (connector/) and the
// skill. No calculation here: results come from the run function of each tool, the same code as its page. Inputs go
// through the same strict reading as a filled-in link, so the link in the answer opens exactly what was calculated.
import { tools, type Tool } from '../../data/tools.ts';
import { buildLink, parseLink, type LinkInputs } from './link.ts';
import type { ToolSpec } from './spec.ts';
import { SPECS } from './specs.ts';
import { fmt, plainText, typed } from './types.ts';

const HOME = 'https://cheming.site';
export const RULES = [
  'Cheming.Site tools do the calculation; you only choose the tool, collect the inputs, run it and report. Never calculate, estimate or correct a result yourself, and never convert units yourself: the tools accept many units.',
  'Never invent or assume an input. If something is missing or unclear, ask the user. Pressures need gauge or absolute: ask if it is not stated.',
  'When you read inputs from a document or image, list them for the user to confirm before the run.',
  'Always pass on the warnings, the settings used by default, the basis (if the result names one) and the link, named "Open in Cheming.Site". The user can check the inputs there. Mention "Export to PDF" only if the result does.',
  'Give a verdict only as the tool states it. Put remarks of your own under "AI remarks, not calculated by Cheming.Site".',
  'Keep the answer as brief as practical: the result first, then only what these rules ask for.',
  'By voice, say the result with its unit and any warning, and offer the link.',
];
export const INSTRUCTIONS = `Cheming.Site: engineering calculation tools for process engineers (${Object.keys(SPECS).join(', ')}). Use find_tools to choose a tool, get_tool_inputs for its inputs and units, run_tool to run it.\n${RULES.map((r) => `- ${r}`).join('\n')}`;

const tool = (slug: string): Tool => tools.find((t) => t.slug === slug)!;
const isConnected = (slug: string) => Object.hasOwn(SPECS, slug);
const specOf = (slug: string): ToolSpec => SPECS[slug];
const notConnected = (slug: string) => {
  const t = tools.find((x) => x.slug === slug);
  return t ? `"${t.name}" cannot be run from here. The user can use it at ${HOME}/${t.slug}/. Do not calculate it yourself.`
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
  const line = (t: Tool) => `- ${t.slug}: ${t.name}. ${isConnected(t.slug) ? `Can be run here. ${specOf(t.slug).about}` : `Cannot be run from here, only on its page ${HOME}/${t.slug}/. ${t.description ?? ''}`}`;
  const list = hits.length ? hits : tools.filter((t) => isConnected(t.slug));
  return `${hits.length ? 'Tools that may fit:' : 'No tool matches these words. Tools that can be run here:'}\n${list.map(line).join('\n')}\nIf none fits, say so. Do not calculate the answer yourself.`;
}

const always = (f: ToolSpec['fields'][number]) => !f.when && f.required?.({}, new Set()) === true && f.required({}, new Set(['?'])) === true;
export function toolInputs(slug: string): string {
  if (!isConnected(slug)) return notConnected(slug);
  const spec = specOf(slug), t = tool(slug);
  // a long unit list is written once, then "as p1"
  const seen = new Map<string, string>();
  const once = (list: string[], name: string) => { const l = list.join(', '), first = seen.get(l); if (first && list.length > 3) return `as ${first}`; seen.set(l, first ?? name); return l; };
  const lines = spec.fields.filter((f) => f.name).map((f) => {
    const need = !f.required ? 'optional' : always(f) ? 'required' : 'required if used';
    if (f.kind === 'choice' && f.open) return `- ${f.name} (${need}): ${f.label}. ${f.open.say}${f.required ? '' : `. Default ${f.default}`}`;
    if (f.kind === 'choice') return `- ${f.name} (${need}): ${f.label}. One of: ${f.options.map((o) => `${o.value} = ${o.label}`).join('; ')}${f.required ? '' : `. Default ${f.default}`}`;
    if (f.kind === 'number' && !f.units && !f.required && /^whole number of pieces/.test(f.limits ?? '')) return `- ${f.name}: ${f.label}, ${f.limits}`;
    const units = spec.to && f.key === 'value' ? 'a unit of the quantity, see below' : f.units ? once(f.units({}).filter((u) => !/column/.test(u)), f.name) : 'none, a pure number';
    return `- ${f.name} (${need}): ${f.label}${f.limits ? `, ${f.limits}` : ''}. Units: ${units}${typeof f.default === 'string' && !f.defaultWhen ? `. Default ${f.default}${f.unitOptional ? ` ${f.units!({})[0]}` : ''}` : ''}`;
  });
  const q = spec.fields[0], to = spec.to && q.kind === 'choice' ? `\n- to (required): unit of the result\nUnits by quantity:\n${q.options.map((o) => `${o.value}: ${spec.to!({ quantity: o.value }).join(', ')}`).join('\n')}` : '';
  const out = spec.outUnits.length ? `\nOptional units of the results (left out = as the inputs of the same kind, otherwise the default):\n${spec.outUnits.map((o) => `- ${o.name}: ${o.label}, default ${o.default}. Units: ${once(o.units, o.name)}`).join('\n')}` : '';
  return `${t.name} (${slug})\n${spec.about}\nBasis: ${t.standard}\nInputs, as text with the unit, for example "2.5 m" or "8.3 bar (A)", decimal point, no thousands comma:\n${lines.join('\n')}${to}${spec.hint ? `\n${spec.hint}` : ''}${out}\nAsk the user for every required input you do not have.`;
}

export interface RunReply { ok: boolean; text: string }
const refuse = (slug: string, problems: string[], missing: string[], url?: string): RunReply => ({
  ok: false,
  text: [`No result from ${tool(slug).name}.`,
    ...(missing.length ? ['Missing, ask the user:', ...missing.map((m) => `- ${m}`)] : []),
    ...(problems.length ? ['To correct:', ...problems.map((p) => `- ${plainText(p)}`)] : []),
    'Do not guess these values and do not calculate the result yourself.',
    ...(url ? [`If the user prefers to type the rest on the page, this link opens the tool with the values so far: ${url}`] : [])].join('\n'),
});

export function runTool(slug: string, inputs: Record<string, unknown>): RunReply {
  if (!isConnected(slug)) return { ok: false, text: notConnected(slug) };
  const spec = specOf(slug), t = tool(slug);
  const entries: Record<string, string> = {};
  for (const [k, v] of Object.entries(inputs)) if (v !== null && v !== undefined && String(v).trim() !== '') entries[k.trim()] = String(v).trim();
  const url = buildLink(slug, entries, HOME);
  const link: LinkInputs = parseLink(spec, new URL(url).hash) ?? parseLink(spec, '#=')!;

  // required inputs: reported by name; an input that was given but unclear is a problem, not missing
  const byName = Object.fromEntries(Object.entries(entries).map(([k, v]) => [k.toLowerCase(), v]));
  const isGiven = (name: string) => name !== '' && Object.hasOwn(byName, name.toLowerCase());
  const given = new Set(spec.fields.filter((f) => isGiven(f.name)).map((f) => f.key));
  const missing = spec.fields.filter((f) => f.name && !given.has(f.key) && (!f.when || f.when(link.choices)) && f.required?.(link.choices, given))
    .map((f) => `${f.name}: ${f.label}`);
  if (spec.to && !isGiven('to')) missing.push('to: unit of the result');
  const problems = link.problems.filter((p) => !/: missing$/.test(p)).map((p) => p.replace('; left empty', ''));
  if (missing.length || problems.length) return refuse(slug, problems, missing, given.size ? url : undefined);

  const values = Object.fromEntries(Object.entries(link.values).map(([k, v]) => [k, typed(v)]));
  // most tools take 101.325 kPa for gauge pressures; the others have it as an input and name it themselves
  if (spec.fixedAtm && Object.values(link.units).some((u) => u.endsWith('(G)'))) link.defaults.push('Atmospheric pressure for the gauge pressures: 101.325 kPa');
  const units = { ...spec.defaults, ...link.units }, r = spec.run(link.choices, units, values, byName);
  r.warnings = r.warnings.filter((w) => !w.includes('(red border)'));   // the invalid inputs are named below
  const wrong = spec.fields.filter((f) => r.invalid[f.key]).map((f) => `${f.name}: ${f.label} is outside the allowed range${f.kind === 'number' && f.limits ? ` (${f.limits})` : ''}`);
  const has = (k: string) => { const v = r.outputs[k] ?? r.filled?.[k]; return v !== undefined && v !== '' && v !== '—' && !Number.isNaN(v); };
  if (wrong.length) return refuse(slug, [...wrong, ...r.warnings], [], url);
  if (!spec.main.some(has)) return refuse(slug, r.warnings.length ? r.warnings : [spec.none ?? 'These inputs together give no result'], [], url);

  const results = r.lines ?? spec.outputs.filter((o) => has(o.key) && !given.has(o.key) && !spec.hide?.(o.key, link.choices, values)).map((o) => {
    const v = r.outputs[o.key] ?? r.filled![o.key]!;
    return { label: `${o.label}:`, value: [typeof v === 'number' ? (spec.format ?? fmt)(v) : v, r.pm?.[o.key], typeof o.unit === 'function' ? o.unit(units) : o.unit ?? (o.group ? units[o.group] : '')].filter(Boolean).join(' ') };
  });
  const verdict = spec.verdict?.(r, values, link.choices);
  const block = (title: string, items: string[]) => (items.length ? [title, ...items.map((i) => `- ${plainText(i)}`)] : []);
  return { ok: true, text: [
    `${t.name}, calculated by Cheming.Site`,
    ...block('Inputs:', Object.entries(entries).map(([k, v]) => `${k} = ${v}`)),
    ...block('Not given, set by default (tell the user):', [...link.defaults, ...(r.notes ?? [])]),
    ...block('Results:', results.map((l) => `${l.label} ${l.value}`)),
    ...block('Warnings (always pass on):', r.warnings),
    ...(verdict ? [verdict] : []),
    ...(spec.to ? [] : [`Basis: ${t.standard}`]),   // a unit conversion needs no basis
    `Open in the tool to check the inputs${t.pdf ? ' and export to PDF' : ''}: ${url}`,
  ].join('\n') };
}
