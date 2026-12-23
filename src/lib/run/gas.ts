// Gas Equation: input checks and results, shared by the page (GasCalc.astro) and the AI Connector.
import { density, massFlow, molarFlow, pressure, solve, stdVolumeFlow, temperature, volumeFlow, type Given, type Unit } from '../calc/gas.ts';
import { formatNumber } from '../calc/types.ts';
import { always, builder, is, type ToolSpec } from './spec.ts';
import { sheet, type RunResult, type Values } from './types.ts';

/** every row has its own unit */
export const GAS_UNITS: Record<string, Unit[]> = { t: temperature, tstd: temperature, p: pressure, pstd: pressure, rho: density, M: massFlow, V: volumeFlow, N: molarFlow, Vstd: stdVolumeFlow };
export const GAS_DEFAULT_UNITS: Record<string, string> = { t: '°C', tstd: '°C', p: 'bar a', pstd: 'bar a', rho: 'kg/m³', M: 'kg/h', V: 'm³/h', N: 'kmol/h', Vstd: 'Std m³/h' };
export const FLOWS: Given[] = ['M', 'V', 'N', 'Vstd'];
/** specific volume unit = the density unit turned over: kg/m³ → m³/kg */
export const flip = (u: string) => { const [a, b] = u.split('/'); return `${b}/${a}`; };

export function runGas({ given, units, values }: { given: Given; units: Record<string, string>; values: Values }): RunResult {
  const s = sheet(GAS_UNITS, units, Object.fromEntries(Object.keys(GAS_UNITS).map((k) => [k, k])), values, true), { read, show } = s, pos = (x: number) => x > 0;
  const r = solve({ T: read('t', pos), p: read('p', pos), Z: read('Z', pos), Mw: read('Mw', pos), Tstd: read('tstd', pos), pstd: read('pstd', pos), given, flow: read(given, (x) => x >= 0) });
  show('uv', r.uv); show('uvStd', r.uvStd); show('rho', r.rho, 'rho');
  const rho = s.outputs.rho;
  s.outputs.v = typeof rho === 'number' ? 1 / rho : rho;
  for (const k of FLOWS) if (k !== given) { s.fill(k, r[k]); s.filled[k] ??= s.none() as number | undefined; }
  return s.result();
}

// ── inputs and results for links and the AI Connector ──
const { num, inferred, outUnit, outs } = builder(GAS_UNITS, GAS_DEFAULT_UNITS), T = { required: always, limits: 'above absolute zero' }, P = { required: always, limits: 'above 0 absolute' };
const flow = (name: string, key: Given, label: string) => num(name, key, label, key, { when: is('given', key), unused: 'give one flow only', limits: '0 or more', ...(key === 'M' ? { label: `${label} (or one of the other flows)` } : {}) });
export const gasSpec: ToolSpec = {
  slug: 'gas-equation', lists: GAS_UNITS, defaults: GAS_DEFAULT_UNITS, fixedAtm: true, main: ['uv'], format: formatNumber,
  about: 'Real-gas law p·V = n·R·T·Z: molar volume, density and specific volume of a gas at actual conditions, and conversion between mass, volume, molar and standard volume flow. Z is an input. Not for liquids or steam (steam).',
  words: 'air gas density ideal gas law density molar volume normal cubic metre nm3 standard conditions scfm sm3 convert gas flow mass volumetric compressibility',
  hint: 'Give one flow (M, V, N or Vstd) to get the other three. Normal conditions: T-standard 0 °C, p-standard 1.01325 bar a; the "Std" units then mean normal volume.',
  fields: [
    inferred('given', (g) => FLOWS.find((k) => g.has(k)) ?? 'M'),
    num('T', 't', 'Gas temperature', 't', T), num('p', 'p', 'Gas pressure', 'p', P), num('Z', 'Z', 'Compressibility factor', '', { default: '1', limits: 'above 0' }),
    num('Mw', 'Mw', 'Molecular weight; needed for density and mass flow', 'kg/kmol|g/mol', { required: (_, g) => g.has('M'), limits: 'above 0' }),
    flow('M', 'M', 'Mass flow'), flow('V', 'V', 'Volumetric flow at T and p'), flow('N', 'N', 'Molar flow'), flow('Vstd', 'Vstd', 'Standard volumetric flow'),
    num('T-standard', 'tstd', 'Standard temperature', 'tstd', { default: '20 °C', limits: 'above absolute zero' }), num('p-standard', 'pstd', 'Standard pressure', 'pstd', { default: '1.01325 bar a', limits: 'above 0 absolute' }),
  ],
  outUnits: [outUnit('unit-density', 'rho', 'Density'), outUnit('unit-M', 'M', 'Mass flow'), outUnit('unit-V', 'V', 'Volumetric flow'), outUnit('unit-N', 'N', 'Molar flow'), outUnit('unit-Vstd', 'Vstd', 'Standard volumetric flow')],
  outputs: [...outs([['uv', 'Molar volume', 'm³/kmol'], ['rho', 'Density', 'rho']]), { key: 'v', label: 'Specific volume', unit: (u) => flip(u.rho) },
    ...outs([['M', 'Mass flow', 'M'], ['V', 'Volumetric flow', 'V'], ['N', 'Molar flow', 'N'], ['Vstd', 'Standard volumetric flow', 'Vstd'], ['uvStd', 'Molar volume at standard conditions (Z = 1)', 'm³/kmol']])],
  run: (c, units, values) => runGas({ given: c.given as Given, units, values }),
};
