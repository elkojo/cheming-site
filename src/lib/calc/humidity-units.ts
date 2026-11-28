// Unit lists of the Humidity tool: one selector per kind of quantity, exact factors (NIST SP 811), plus the
// Metric / Non-metric presets (owner 2026-11-28). Vaisala's inverse gr/ft³ and lb/ft³ conversions were wrong
// (they divided instead of multiplying); here every unit is a plain factor to SI.
import type { Unit } from './units.ts';

const FT = 0.3048, LB = 0.45359237, GR = 64.79891e-6, IN = 0.0254;
const PSI = LB * 9.80665 / (IN * IN), ATM = 101325, MMHG = 133.322387415, BTU = 1055.05585262, CAL = 4.1868;
const u = (label: string, f: number, off?: number): Unit => (off === undefined ? { label, f } : { label, f, off });

export type HuCat = 'temp' | 'dtemp' | 'p' | 'pw' | 'elev' | 'x' | 'A' | 'ppm' | 'h' | 'rho' | 'v';
const PABS: [string, number][] = [['hPa', 100], ['mbar', 100], ['kPa', 1e3], ['bar', 1e5], ['MPa', 1e6], ['Pa', 1], ['atm', ATM],
  ['psi', PSI], ['mm Hg', MMHG], ['in Hg', MMHG * 25.4]];
export const HU_UNITS: Record<HuCat, Unit[]> = {
  temp: [u('°C', 1, 273.15), u('°F', 5 / 9, 459.67), u('K', 1, 0), u('°R', 5 / 9, 0)],
  dtemp: [u('Δ°C', 1), u('Δ°F', 5 / 9), u('ΔK', 1), u('Δ°R', 5 / 9)],
  // total pressure: absolute, and gauge against the standard atmosphere
  p: [...PABS.map(([l, f]) => u(`${l} (A)`, f, 0)), ...[['kPa', 1e3], ['bar', 1e5], ['psi', PSI]].map(([l, f]) => u(`${l} (G)`, f as number, ATM / (f as number)))],
  pw: PABS.map(([l, f]) => u(l, f)),
  elev: [u('m', 1), u('ft', FT)],
  x: [u('g/kg', 1e-3), u('kg/kg', 1), u('gr/lb', GR / LB)],
  A: [u('g/m³', 1e-3), u('kg/m³', 1), u('mg/m³', 1e-6), u('gr/ft³', GR / FT ** 3)],
  ppm: [u('ppm', 1), u('%', 1e4)],
  h: [u('kJ/kg', 1e3), u('BTU/lb', BTU / LB), u('kcal/kg', CAL * 1e3)],
  rho: [u('kg/m³', 1), u('lb/ft³', LB / FT ** 3)],
  v: [u('m³/kg', 1), u('ft³/lb', FT ** 3 / LB)],
};
export const PRESET_UNITS: Record<'metric' | 'nonmetric', Record<HuCat, string>> = {
  metric: { temp: '°C', dtemp: 'Δ°C', p: 'hPa (A)', pw: 'hPa', elev: 'm', x: 'g/kg', A: 'g/m³', ppm: 'ppm', h: 'kJ/kg', rho: 'kg/m³', v: 'm³/kg' },
  nonmetric: { temp: '°F', dtemp: 'Δ°F', p: 'psi (A)', pw: 'in Hg', elev: 'ft', x: 'gr/lb', A: 'gr/ft³', ppm: 'ppm', h: 'BTU/lb', rho: 'lb/ft³', v: 'ft³/lb' },
};
export const HU_DEFAULT_UNITS = PRESET_UNITS.metric;
export const unitOf = (cat: HuCat, label: string) => HU_UNITS[cat].find((x) => x.label === label) ?? HU_UNITS[cat][0];
