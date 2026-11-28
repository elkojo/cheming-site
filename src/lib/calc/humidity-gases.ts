// Gas data for the Humidity tool: carrier-gas constants, ideal-gas heat capacity, water–gas cross second virial
// coefficients and Henry's constants. Owner's choices 2026-11-28: Vaisala's eight gases as presets plus any compound
// of the Properties tool; water–gas virial coefficients from published first-principles correlations where they exist,
// otherwise estimated (Perry's generalized correlation with a water–gas k_ij fitted by us, flagged in the UI).
import { COMPOUNDS, evaluate, type Compound } from './properties.ts';

export const R = 8.314462618;              // J/(mol·K), CODATA 2018
const C = (cm3: number) => cm3 * 1e-6;     // cm³/mol → m³/mol

/** B(T) = Σ cᵢ·(T/100 K)^dᵢ in cm³/mol (form used by Harvey & Lemmon 2004 and the NIST water–gas papers) */
const powSum = (c: number[], d: number[]) => (T: number) => C(c.reduce((s, ci, i) => s + ci * (T / 100) ** d[i], 0));

/** Second virial coefficient of water, Harvey & Lemmon (2004) Eq. 6 / Table 4: B/B₀ = Σ aᵢ(T/100 K)^bᵢ with
 *  B₀ = 1000 cm³/mol; m³/mol. */
const BwwRed = powSum([0.34404, -0.75826, -24.219, -3978.2], [-0.5, -0.8, -3.35, -8.3]);
export const Bww = (T: number) => 1000 * BwwRed(T);

/** Generalized second virial coefficient (Pitzer/Abbott), Perry 7th ed. Eqs. 4-203, 4-208, 4-209, with the
 *  Prausnitz combining rules Eqs. 4-214 to 4-218 for a cross coefficient; m³/mol. */
export interface Crit { Tc: number; Pc: number; omega: number; Vc: number; Zc: number }
export function Bgen(T: number, a: Crit, b: Crit = a, kij = 0): number {
  const Tc = Math.sqrt(a.Tc * b.Tc) * (1 - kij);
  const omega = (a.omega + b.omega) / 2;
  const Zc = (a.Zc + b.Zc) / 2;
  const Vc = ((Math.cbrt(a.Vc) + Math.cbrt(b.Vc)) / 2) ** 3;
  const Pc = a === b ? a.Pc : Zc * R * Tc / Vc;
  const Tr = T / Tc;
  return (0.083 - 0.422 / Tr ** 1.6 + omega * (0.139 - 0.172 / Tr ** 4.2)) * R * Tc / Pc;
}
/** Water critical constants for the generalized cross coefficient (IAPWS critical point; ω and Z_c from the
 *  Properties data: CoolProp / calc). */
export const WATER_CRIT: Crit = { Tc: 647.096, Pc: 22.064e6, omega: 0.3443, Vc: 18.015268e-3 / 322, Zc: 0.229 };
/** k_ij for water with a gas that has no published B₁₂: one value fitted by least squares to the first-principles
 *  B₁₂ of N₂, O₂, Ar, CO₂ and CH₄ (250–500 K). With it the estimate stays within about ±50 cm³/mol of those
 *  (rms 28 cm³/mol); without it (k_ij = 0) the generalized correlation is 2–4 times too negative for water. */
export const KIJ_WATER = 0.226;

/** IAPWS G7-04 (2004/2018) Henry's constant: ln(k_H/p*) = A/T_R + B·τ^0.355/T_R + C·T_R^−0.41·e^τ,
 *  T_R = T/647.096 K, τ = 1 − T_R, p* = vapour pressure of water. Table 2 (solvent H₂O): A, B, C, T_min, T_max (K). */
export type Henry = [number, number, number, number, number];
export function henryK(h: Henry, T: number, psat: (T: number) => number): number {
  const Tx = Math.min(Math.max(T, h[3]), h[4]);   // outside the fitted range: the end value (the term is small)
  const Tr = Tx / 647.096, tau = 1 - Tr;
  return psat(Tx) * Math.exp(h[0] / Tr + h[1] * tau ** 0.355 / Tr + h[2] * Tr ** -0.41 * Math.exp(tau));
}

export interface GasModel {
  id: string;
  name: string;
  /** molar mass, kg/mol */
  M: number;
  crit: Crit;
  /** ideal-gas molar heat capacity J/(mol·K) and its validity range */
  cp: (T: number) => number;
  cpRange: [number, number];
  /** water–gas cross second virial coefficient, m³/mol */
  Bgw: (T: number) => number;
  /** where B_gw comes from: a published correlation (with its range) or our estimate */
  bgwSource: 'published' | 'estimate';
  bgwRange?: [number, number];
  /** Henry's constant data (IAPWS G7-04), or a mixture of them (air); none = solubility term left out */
  henry?: Henry | [Henry, number][];
  /** air: Greenspan/Hardy enhancement factor up to 2 MPa and Hyland's full virial set above */
  air?: boolean;
  /** vapour pressure of the gas itself (Pa), to warn when it would condense; from the Properties data */
  ps?: (T: number) => number;
}

const byFormula = (f: string) => COMPOUNDS.find((c) => c.f === f)!;
function critOf(c: Compound): Crit | undefined {
  const k = c.c;
  if (!k.Tc || !k.Pc || !k.omega) return undefined;
  const Tc = k.Tc[0], Pc = k.Pc[0], omega = k.omega[0];
  const Zc = k.Zc?.[0] ?? (k.Vc ? Pc * k.Vc[0] / (R * Tc) : 0.29 - 0.08 * omega);   // Pitzer estimate if missing
  const Vc = k.Vc?.[0] ?? Zc * R * Tc / Pc;
  return { Tc, Pc, omega, Vc, Zc };
}
function cpOf(c: Compound): { cp: (T: number) => number; range: [number, number] } | undefined {
  const k = c.k?.cp;
  if (!k) return undefined;
  const r = k.T && k.T[0] != null && k.T[1] != null ? [k.T[0], k.T[1]] as [number, number] : [50, 1500] as [number, number];
  return { cp: (T: number) => evaluate(k, T, 'cp'), range: r };
}

// IAPWS G7-04 Table 2 (H₂O solvent)
const HENRY: Record<string, Henry> = {
  Ar: [-8.40954, 4.29587, 10.52779, 273.19, 568.36],
  H2: [-4.73284, 6.08954, 6.06066, 273.15, 636.09],
  N2: [-9.67578, 4.72162, 11.70585, 278.12, 636.46],
  O2: [-9.44833, 4.43822, 11.42005, 274.15, 616.52],
  CO2: [-8.55445, 4.01195, 9.52345, 274.19, 642.66],
  CH4: [-10.44708, 4.66491, 12.12986, 275.46, 633.11],
  SF6: [-16.56118, 2.15289, 20.35440, 283.14, 505.55],
};

/** Air as N₂/O₂/Ar in the proportions of Harvey & Huang (2007), renormalized from Giacomo's standard air. */
export const AIR_X = { N2: 0.78135, O2: 0.20948, Ar: 0.00917 };
// first-principles B₁₂ correlations, B = Σ cᵢ(T/100 K)^dᵢ cm³/mol
const B_AR = powSum([96.1591, -211.074, -96.4425, -12.6006], [-0.31, -0.82, -2.24, -4.60]);   // Hodges et al. 2002 via Harvey & Huang 2007 Table I
const B_N2 = powSum([67.595, -249.83, -204.38], [-0.24, -1.06, -3.22]);                       // Tulegenov et al. 2007 via Harvey & Huang 2007
const B_O2 = powSum([124.605, -214.421, -102.818, -22.36], [-0.33, -0.73, -2.03, -4.07]);     // Wheatley & Harvey 2007 via Harvey & Huang 2007
const B_AIR = powSum([66.5687, -238.834, -176.755], [-0.237, -1.048, -3.183]);                 // Harvey & Huang 2007 Eq. 5
const B_CO2 = powSum([47.54, -658.04, -3969.1, -24225], [-0.126, -1.34, -3.75, -7.6]);         // Wheatley & Harvey 2011 Table I
const B_H2 = powSum([33.047, -250.41, 285.42, -186.78], [-0.21, -1.50, -2.26, -3.21]);         // Hodges et al. 2004 Table VI
/** CH₄–H₂O, Akin-Ojo, Harvey & Szalewicz 2006 Eq. 9: B = Σ aₙ(T₀/T)ⁿ, T₀ = 599.216 K, cm³/mol */
const A_CH4 = [109.447, -227.694, 182.497, -80.944, 18.368, -1.673];
const B_CH4 = (T: number) => C(A_CH4.reduce((s, a, i) => s + a * (599.216 / T) ** (i + 1), 0));

function fromCompound(c: Compound, id = c.n): GasModel | undefined {
  const crit = critOf(c), cp = cpOf(c), M = c.c.MW?.[0];
  if (!crit || !cp || !M) return undefined;
  const psk = c.k?.ps;
  return {
    id, name: c.n, M: M / 1000, crit, cp: cp.cp, cpRange: cp.range,
    Bgw: (T) => Bgen(T, WATER_CRIT, crit, KIJ_WATER), bgwSource: 'estimate',
    ps: psk ? (T: number) => (T < crit.Tc ? evaluate(psk, T, 'ps') : NaN) : undefined,
  };
}
function preset(f: string, id: string, name: string, Bgw: (T: number) => number, bgwRange: [number, number]): GasModel {
  const g = fromCompound(byFormula(f), id)!;
  return { ...g, name, Bgw, bgwSource: 'published', bgwRange, henry: HENRY[id] };
}

const N2 = byFormula('N2'), O2 = byFormula('O2'), AR = byFormula('Ar');
const mix = (pick: (c: Compound) => number) => AIR_X.N2 * pick(N2) + AIR_X.O2 * pick(O2) + AIR_X.Ar * pick(AR);
const airC = COMPOUNDS.find((c) => c.n === 'Air')!;
const AIR_OMEGA = mix((c) => c.c.omega![0]), AIR_ZC = mix((c) => c.c.Zc![0]);
const AIR: GasModel = {
  id: 'air', name: 'Air', M: airC.c.MW![0] / 1000,
  crit: { Tc: airC.c.Tc![0], Pc: airC.c.Pc![0], omega: AIR_OMEGA, Zc: AIR_ZC, Vc: AIR_ZC * R * airC.c.Tc![0] / airC.c.Pc![0] },
  cp: (T) => mix((c) => evaluate(c.k!.cp!, T, 'cp')), cpRange: [50, 1000],
  Bgw: B_AIR, bgwSource: 'published', bgwRange: [150, 2000],
  henry: [[HENRY.N2, AIR_X.N2], [HENRY.O2, AIR_X.O2], [HENRY.Ar, AIR_X.Ar]], air: true,
};
/** SF₆ is not in the Properties data: constants and ideal-gas c_p from the reference equation of state of
 *  Guder & Wagner (2009) as implemented in CoolProp (c_p fitted 200–1000 K, within 0.3 %). */
const SF6: GasModel = {
  id: 'SF6', name: 'Sulfur hexafluoride (SF₆)', M: 0.146055419,
  crit: { Tc: 318.7232, Pc: 3754983, omega: 0.21, Vc: 1 / 5082.317, Zc: 3754983 / (5082.317 * R * 318.7232) },
  cp: (T) => R * (-4.02681 + T * (0.084742 + T * (-0.000135946 + T * (1.04329e-7 + T * -3.11611e-11)))), cpRange: [200, 1000],
  Bgw: (T) => Bgen(T, WATER_CRIT, SF6.crit, KIJ_WATER), bgwSource: 'estimate', henry: HENRY.SF6,
};

export const PRESETS: GasModel[] = [
  AIR,
  preset('CH4', 'CH4', 'Methane (CH₄)', B_CH4, [200, 1000]),
  preset('CO2', 'CO2', 'Carbon dioxide (CO₂)', B_CO2, [200, 2000]),
  SF6,
  preset('Ar', 'Ar', 'Argon (Ar)', B_AR, [100, 2000]),
  preset('O2', 'O2', 'Oxygen (O₂)', B_O2, [100, 2000]),
  preset('N2', 'N2', 'Nitrogen (N₂)', B_N2, [100, 2000]),
  preset('H2', 'H2', 'Hydrogen (H₂)', B_H2, [200, 2000]),
];

/** Any compound from the Properties data (needs T_c, P_c, ω and an ideal-gas c_p correlation); water excluded. */
export function gasFromCompound(name: string): GasModel | undefined {
  const c = COMPOUNDS.find((x) => x.n === name);
  if (!c || c.f === 'H2O') return undefined;
  const g = fromCompound(c);
  if (!g) return undefined;
  const h = c.f && HENRY[c.f];
  return h ? { ...g, henry: h } : g;
}
export const usableCompounds = (): string[] => COMPOUNDS.filter((c) => c.f !== 'H2O' && c.n !== 'Air' && critOf(c) && cpOf(c) && c.c.MW).map((c) => c.n);

/** Second virial coefficient of the gas itself: generalized correlation (air: Hyland 1975 Eq. 4 is used in the
 *  air virial set instead, see humidity.ts). m³/mol */
export const Bgg = (g: GasModel, T: number) => Bgen(T, g.crit);
