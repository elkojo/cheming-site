// API 526 valve body for an orifice letter: shared by PSV and the two fire-case tools (results vtype, trange, body, cls, plim, olim).
import { PATM } from '../calc/psv.ts';
import { pickBody, PSI, toF } from '../calc/psvl.ts';
import { TABLE526, type Mat526 } from '../calc/psvl-api526.ts';
import type { OutSpec } from './spec.ts';

export const VALVES: [string, string][] = [['conventional', 'Conventional'], ['bellows', 'Balanced bellows'], ['pilot', 'Pilot-operated']];
export const MATERIALS: [string, string][] = [['cs', 'Carbon steel'], ['crmo', 'Cr-Mo steel'], ['ss', 'Stainless steel']];

export const BODY_OUTS: OutSpec[] = [
  { key: 'vtype', label: 'Valve' }, { key: 'trange', label: 'Temperature range used' }, { key: 'body', label: 'Valve body, inlet × orifice × outlet' }, { key: 'cls', label: 'Flange classes, inlet × outlet (ASME B16.5)' },
  { key: 'plim', label: 'Set-pressure limit of this valve', group: 'p' }, { key: 'olim', label: 'Outlet pressure limit (at 100 °F)', group: 'p' },
];
export const gauge = (psig: number) => psig * PSI + PATM;   // Pa abs
const VT: Record<string, string> = { conventional: 'Spring-loaded, conventional', bellows: 'Spring-loaded, balanced bellows', pilot: 'Pilot-operated' };

interface Sink { say(k: string, v: string | undefined): void; show(k: string, v: number | undefined, c?: 'p'): void; warn(step: string, text: string): void }
export interface Body526 { letter?: string; kind: 's' | 'p'; bp?: ReturnType<typeof pickBody> }
/** Ps set pressure, T temperature, Pb back pressure (Pa abs, K); several = PSV with more relief cases */
export function valve526(s: Sink, step: string, q: { letter?: string; valve: string; mat: Mat526; Ps: number; T: number; Pb: number; several?: boolean }): Body526 {
  const { letter, mat } = q, kind = q.valve === 'pilot' ? 'p' : 's';
  s.say('vtype', letter ? `${VT[q.valve]} (API 526 Table ${TABLE526[letter][kind]})` : undefined);
  const bp = letter && Number.isFinite(q.Ps) && Number.isFinite(q.T) && q.Pb >= 0 ? pickBody(letter, kind, mat, q.Ps - PATM, q.T, q.Pb - PATM, q.valve === 'bellows') : undefined;
  const tCell = (F: number) => `${F} °F (${Math.round((F - 32) * 5 / 9)} °C)`, c = bp?.chosen;
  s.say('trange', bp?.range ? `${tCell(bp.range[0])} to ${tCell(bp.range[1])}` : bp && bp.why !== 'material' ? `outside the tables (${Math.round(toF(q.T))} °F)` : bp ? '–' : undefined);
  s.say('body', c ? `${c.r.b} (${c.r.b.replace(/^(\d+½?)[A-Z](\d+½?)$/, '$1 in × $2 in')})` : bp ? 'none fits' : undefined);
  s.say('cls', c ? `${c.r.ci} × ${c.r.co}` : undefined);
  s.show('plim', c?.limit != null ? gauge(c.limit) : undefined, 'p');
  s.show('olim', c ? gauge(c.out) : undefined, 'p');
  if (bp && !c) s.warn(step, {
    material: mat === 'crmo' && kind === 'p' ? 'API 526 has no chrome-molybdenum pilot-operated valves: choose another material or a spring-loaded valve.' : 'No API 526 valve of this material for this orifice.',
    temperature: `No API 526 ${mat === 'cs' ? 'carbon steel' : mat === 'crmo' ? 'Cr-Mo' : 'stainless'} ${kind === 's' ? 'spring-loaded' : 'pilot-operated'} valve at ${Math.round(toF(q.T))} °F: ${mat === 'cs' ? 'carbon steel is listed from −20 to 800 °F (pilot: to 500 °F); above 800 °F use Cr-Mo or stainless steel.' : mat === 'crmo' ? 'Cr-Mo is listed for 801–1000 °F only.' : 'outside the listed range.'}`,
    pressure: `The set pressure is above the highest limit of this orifice at this temperature: choose another material, ${q.several ? '' : 'or '}several smaller valves, or consult the manufacturer.`,
    outlet: `The ${q.several ? 'highest back pressure is above the outlet limit' : 'back pressure is above the outlet pressure limit'} of every body that holds the set pressure: check a balanced or pilot-operated valve, or consult the manufacturer.`,
  }[bp.why!]);
  return { letter, kind, bp };
}
