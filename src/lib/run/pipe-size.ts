// Pipe Size: input checks, results and warnings, shared by the page (PipeSizeCalc.astro) and the AI Connector.
import { econPipe, type Result } from '../calc/pipesize.ts';
import { DEFAULT_SETTINGS, quantity, type Unit } from '../calc/units.ts';
import { always, builder, type Given, type ToolSpec } from './spec.ts';
import { sheet, type RunResult, type Values } from './types.ts';

const U = (q: string) => quantity(q).units(DEFAULT_SETTINGS);
const LEN: Unit[] = [{ label: 'mm', f: 1e-3 }, { label: 'm', f: 1 }, { label: 'in', f: 0.0254 }, { label: 'ft', f: 0.3048 }], VEL: Unit[] = [{ label: 'm/s', f: 1 }, { label: 'ft/s', f: 0.3048 }];
/** Each input and each result row has its own unit. */
export const PIPE_UNITS = { W: U('mflow'), Q: U('vflow'), rho: U('density'), mu: U('mu'), d: LEN, v: VEL, upd: LEN, upv: VEL, dnd: LEN, dnv: VEL };
export type PipeUnitKey = keyof typeof PIPE_UNITS;
export const PIPE_DEFAULT_UNITS: Record<PipeUnitKey, string> = { W: 'kg/h', Q: 'm³/h', rho: 'kg/m³', mu: 'cP', d: 'mm', v: 'm/s', upd: 'mm', upv: 'm/s', dnd: 'mm', dnv: 'm/s' };
const CAT = Object.fromEntries(Object.keys(PIPE_UNITS).map((k) => [k, k])) as Record<PipeUnitKey, PipeUnitKey>;

export interface PipeRunInput { given: 'W' | 'Q'; units: Record<PipeUnitKey, string>; values: Values }
export interface PipeRun extends RunResult { /** an input is invalid */ bad: boolean }

/** Results per material: key-cs, key-ss. "—" = no standard pipe. */
export function runPipeSize({ given, units, values }: PipeRunInput): PipeRun {
  const s = sheet(PIPE_UNITS, units, CAT, values), pos = (x: number) => x > 0;
  const rho = s.read('rho', pos), mu = s.read('mu', pos), flow = s.read(given, pos);
  const q = given === 'Q' ? flow : flow / rho, W = given === 'W' ? flow : flow * rho;
  if (given === 'W') s.fill('Q', q); else s.fill('W', W);
  const ok = [q, rho, mu].every(Number.isFinite), low: string[] = [];
  for (const m of ['cs', 'ss'] as const) {
    const r: Result | undefined = ok ? econPipe(m, q, rho, mu) : undefined;
    const put = (k: string, v: number | undefined, u?: PipeUnitKey) => { s.show(`${k}-${m}`, v, u); if (r && v === undefined) s.outputs[`${k}-${m}`] = '—'; };
    put('d', r?.d, 'd'); put('v', r?.v, 'v'); put('re', r?.re);
    for (const [k, p] of [['up', r?.up], ['dn', r?.down]] as const) {
      s.outputs[`${k}-${m}`] = p ? `NPS ${p.pipe.nps} ${p.sched} (DN ${p.pipe.dn})` : r ? '—' : undefined;
      put(`${k}d`, p?.d, `${k}d`); put(`${k}v`, p?.v, `${k}v`);
    }
    if (r && r.re < 4000) low.push(m === 'cs' ? 'carbon steel' : 'stainless steel');
  }
  // The correlation is for turbulent flow (owner 2026-12-16: warn below Re 4000, the Pressure Loss tools' transitional limit).
  const warnings = low.length ? [`Reynolds number below 4000 (${low.join(' and ')}): the flow is not fully turbulent, and the correlation is for turbulent flow. Treat the economic size as a rough guide and check the pressure drop.`] : [];
  return { outputs: s.outputs, invalid: s.invalid, filled: s.filled, warnings, bad: s.bad };
}

// ── inputs and results for links and the AI Connector ──
const { num, inferred, outUnit, outs } = builder(PIPE_UNITS, PIPE_DEFAULT_UNITS);
const flow = { limits: 'above 0; give exactly one of W and Q', unused: 'give only one of W and Q', required: (_: unknown, g: Given) => !g.has('W') && !g.has('Q') };
export const pipeSizeSpec: ToolSpec = {
  slug: 'pipe-size', lists: PIPE_UNITS, defaults: PIPE_DEFAULT_UNITS, main: ['d-cs'],
  about: 'Economic inside diameter and velocity of a carbon-steel and a stainless-steel line, with the standard pipe at or above it (Schedule STD, 10S) and the next size down. Economic optimum only, for turbulent flow: it does not check velocity limits (erosion, noise, vibration) or the allowed pressure drop. For gases, and for stainless steel in particular, it can give high velocities.',
  words: 'line piping diameter economic optimum velocity nps dn schedule sizing',
  hint: 'Give exactly one of W and Q.',
  fields: [
    inferred('given', (g) => (g.has('W') || !g.has('Q') ? 'W' : 'Q')),
    num('W', 'W', 'Mass flow', 'W', { ...flow, when: (c) => c.given === 'W' }), num('Q', 'Q', 'Volume flow', 'Q', { ...flow, when: (c) => c.given === 'Q' }),
    num('rho', 'rho', 'Density', 'rho', { required: always, limits: 'above 0' }), num('mu', 'mu', 'Viscosity', 'mu', { required: always, limits: 'above 0' }),
  ],
  outUnits: [outUnit('unit-diameter', 'd', 'Diameters', ['upd', 'dnd']), outUnit('unit-velocity', 'v', 'Velocities', ['upv', 'dnv'])],
  outputs: outs([['W', 'Mass flow', 'W'], ['Q', 'Volume flow', 'Q'], ...(['cs', 'ss'] as const).flatMap((m): [string, string, string?][] => {
    const n = m === 'cs' ? 'Carbon steel' : 'Stainless steel';
    return [[`d-${m}`, `${n}: economic inside diameter`, 'd'], [`v-${m}`, `${n}: economic velocity`, 'v'], [`re-${m}`, `${n}: Reynolds number`],
      [`up-${m}`, `${n}: standard pipe`], [`upd-${m}`, `${n}: standard pipe, inside diameter`, 'upd'], [`upv-${m}`, `${n}: standard pipe, velocity`, 'upv'],
      [`dn-${m}`, `${n}: next size down`], [`dnd-${m}`, `${n}: next size down, inside diameter`, 'dnd'], [`dnv-${m}`, `${n}: next size down, velocity`, 'dnv']];
  })]),
  run: (c, units, values) => runPipeSize({ given: c.given as 'W', units: units as Record<PipeUnitKey, string>, values }),
};
