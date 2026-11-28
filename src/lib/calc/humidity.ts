// Humidity — new native tool (not a Zoho rebuild), inspired by the Vaisala Humidity Calculator. Owner's choices
// 2026-11-28 (see ROADMAP): IAPWS saturation pressures; enhancement factor Greenspan/Hardy for air up to 2 MPa
// (as Vaisala) and the virial equation of Hyland (1975, Eq. A-4) for air above 2 MPa and for every other gas;
// real-gas density (second virial); wet bulb thermodynamic (adiabatic saturation) or psychrometer (WMO); 13 linked
// humidity quantities, ± uncertainty from the known value and the temperature.
// SI inside: T in K, pressures in Pa, mixing ratio in kg/kg, enthalpy in J/kg.
import { R, Bww, Bgg, henryK, type GasModel } from './humidity-gases.ts';
import { stateAt } from './if97.ts';

export const MW = 0.018015268;            // kg/mol, water (IAPWS-95)
export const T0 = 273.15;
export const TC = 647.096, PC = 22.064e6; // critical point of water (IAPWS)
export const TT = 273.16, PT = 611.657;   // triple point

// ── Saturation pressure of pure water and ice ─────────────────────────────────────────────────────────────
/** Over liquid water, IAPWS SR1-86(1992) Eq. 1 (Wagner & Pruß), 273.16 K to T_c. */
export function psLiquid(T: number): number {
  const t = 1 - T / TC;
  return PC * Math.exp(TC / T * (-7.85951783 * t + 1.84408259 * t ** 1.5 - 11.7866497 * t ** 3 + 22.6807411 * t ** 3.5
    - 15.9618719 * t ** 4 + 1.80122502 * t ** 7.5));
}
/** Over supercooled water below the triple point: Sonntag (1990), as used by WMO and Vaisala, scaled to meet the
 *  IAPWS value at 273.16 K (the scaling changes it by 0.0004 %). */
const sonntagW = (T: number) => Math.exp(-6096.9385 / T + 21.2409642 - 2.711193e-2 * T + 1.673952e-5 * T * T + 2.433502 * Math.log(T));
const SONNTAG_SCALE = psLiquid(TT) / sonntagW(TT);
/** Saturation pressure over (supercooled) liquid water, Pa. */
export const psWater = (T: number) => (T >= TT ? psLiquid(T) : sonntagW(T) * SONNTAG_SCALE);
/** Over ice Ih, IAPWS R14-08(2011) Eq. 6, 50 K to 273.16 K. */
export function psIce(T: number): number {
  const th = T / TT;
  return PT * Math.exp((-21.2144006 * th ** 0.00333333333 + 27.3203819 * th ** 1.20666667 - 6.10598130 * th ** 1.70333333) / th);
}

// ── Condensed-phase molar volume (for the Poynting term) ─────────────────────────────────────────────────
/** saturated liquid density, IAPWS SR1-86 Eq. 2 (kg/m³); below 0 °C the equation is extrapolated (term is small) */
export function rhoLiquid(T: number): number {
  const t = 1 - Math.min(T, TC) / TC;
  return 322 * (1 + 1.99274064 * t ** (1 / 3) + 1.09965342 * t ** (2 / 3) - 0.510839303 * t ** (5 / 3) - 1.75493479 * t ** (16 / 3)
    - 45.5170352 * t ** (43 / 3) - 6.74694450e5 * t ** (110 / 3));
}
/** ice specific volume at 1 atm, Hyland (1975) Eq. 2, cm³/g → molar volume m³/mol */
const vIce = (T: number) => (1.074351 - 0.867004e-4 * T + 0.656565e-6 * T * T - 0.430316e-9 * T ** 3) * 1e-3 * MW;

// ── Enhancement factor ───────────────────────────────────────────────────────────────────────────────────
export type Over = 'water' | 'ice';
/** Greenspan (1975) form, ITS-90 coefficients of Hardy (1998) as given in Vaisala's eBook Table 2. t in °C. */
const HARDY = {
  water: { A: [3.53624e-4, 2.9328363e-5, 2.6168979e-7, 8.5813609e-9], B: [-10.7588, 6.3268134e-2, -2.5368934e-4, 6.3405286e-7] },
  supercooled: { A: [3.62183e-4, 2.6061244e-5, 3.8667770e-7, 3.8268958e-9], B: [-10.7604, 6.3987441e-2, -2.6351566e-4, 1.6725084e-6] },
  ice: { A: [3.64449e-4, 2.9367585e-5, 4.8874766e-7, 4.3669918e-9], B: [-10.7271, 7.6215115e-2, -1.7490155e-4, 2.4668279e-6] },
};
export const GREENSPAN_PMAX = 2e6;
function fGreenspan(t: number, p: number, es: number, over: Over): number {
  const c = over === 'ice' ? HARDY.ice : t < 0 ? HARDY.supercooled : HARDY.water;
  const alpha = c.A[0] + t * (c.A[1] + t * (c.A[2] + t * c.A[3]));
  const beta = Math.exp(c.B[0] + t * (c.B[1] + t * (c.B[2] + t * c.B[3])));
  return Math.exp(alpha * (1 - es / p) + beta * (p / es - 1));
}
/** Coefficients for Hyland's Eq. A-4 (all SI: m³/mol, m⁶/mol², mole fraction/Pa). */
export interface VirialSet { Baa: number; Bww: number; Baw: number; k: number; Caaa?: number; Caaw?: number; Caww?: number; Cwww?: number }
/** Hyland (1975) air set: Eqs. 4, 5, 6, 9, A-5, A-6, A-7 and Table 1 (1 bar); valid −50 to 90 °C. */
export function hylandAir(T: number): VirialSet {
  const t = T - T0;
  const Bw = 33.97 - 55306 / T * 10 ** (72000 / (T * T));                 // cm³/mol (A-5)
  const k = (t >= 0 ? 23.5199 - 0.60277 * t + 0.11518e-1 * t ** 2 - 0.12556e-3 * t ** 3 + 0.74217e-6 * t ** 4 - 0.17765e-8 * t ** 5 : 23.5199) * 1e-6 / 1e5;
  return {
    Baa: (-13.5110 + 0.24311 * t - 0.10846e-2 * t ** 2 + 0.42504e-5 * t ** 3 - 0.81851e-8 * t ** 4) * 1e-6,
    Caaa: (1314.2 - 0.89988 * t - 0.30474e-2 * t ** 2 + 0.42015e-4 * t ** 3 - 0.40869e-6 * t ** 4 + 0.43810e-8 * t ** 5 - 0.20677e-10 * t ** 6) * 1e-12,
    Caaw: (860.82 - 2.4454 * t + 0.94106e-2 * t ** 2 + 0.14909e-3 * t ** 3 - 0.59389e-6 * t ** 4 + 0.30265e-8 * t ** 5) * 1e-12,
    Baw: -(36.98928 - 0.331705 * t + 0.139035e-2 * t ** 2 - 0.574154e-5 * t ** 3 + 0.326513e-7 * t ** 4 - 0.142805e-9 * t ** 5) * 1e-6,
    Bww: Bw * 1e-6,
    Cwww: (2.85558 * Bw ** 3 / T + Bw * Bw) * 1e-12,
    Caww: (-0.20263 + 0.52695e-2 * t - 0.74761e-4 * t ** 2 + 0.57576e-6 * t ** 3 - 0.18065e-8 * t ** 4) * 1e6 * 1e-12,
    k,
  };
}
/** Hyland (1975) Eq. A-4, solved by iteration for f. vc = molar volume of the condensed phase. */
export function fVirial(T: number, P: number, es: number, vc: number, c: VirialSet): number {
  const RT = R * T, { Baa, Bww: Bw, Baw } = c;
  const Caaa = c.Caaa ?? 0, Caaw = c.Caaw ?? 0, Caww = c.Caww ?? 0, Cwww = c.Cwww ?? 0;
  let f = 1;
  for (let i = 0; i < 100; i++) {
    const xa = 1 - f * es / P, P2 = P * P;
    let s = vc * (P - es) + RT * Math.log(1 - c.k * xa * P) + Baa * xa * xa * P - Bw * (P - es - xa * xa * P)
      + Caaa * xa ** 3 * P2 / RT
      + Caaw * 3 * xa * xa * (1 - 2 * xa) * P2 / (2 * RT) - Caww * 3 * xa * xa * (1 - xa) * P2 / RT
      - Baa * Baa * 3 * xa ** 4 * P2 / (2 * RT) - Cwww * ((1 + 2 * xa) * (1 - xa) ** 2 * P2 - es * es) / (2 * RT)
      - Baa * Bw * xa * xa * (1 - 3 * xa) * (1 - xa) * P2 / RT
      - Bw * Bw * (es * es - (1 + 3 * xa) * (1 - xa) ** 3 * P2) / (2 * RT)
      + Baw * (-2 * xa * xa * P - Baa * 2 * xa ** 3 * (2 - 3 * xa) * P2 / RT + Bw * 6 * xa * xa * (1 - xa) ** 2 * P2 / RT)
      - Baw * Baw * 2 * xa * xa * (1 - xa) * (1 - 3 * xa) * P2 / RT;
    const fn = Math.exp(s / RT);
    if (!Number.isFinite(fn)) return NaN;
    if (Math.abs(fn - f) < 1e-14) return fn;
    f = fn;
  }
  return f;
}
const henryOf = (g: GasModel, T: number): number => {   // mole fraction per Pa (= 1/k_H)
  if (!g.henry) return 0;
  const Tl = Math.max(T, T0);                            // over ice: the value for water at 0 °C (as Hyland)
  const list = (Array.isArray(g.henry[0]) ? g.henry : [[g.henry, 1]]) as [[number, number, number, number, number], number][];
  return list.reduce((s, [h, x]) => s + x / henryK(h, Tl, psLiquid), 0);
};
/** Which method gives f (shown in the UI). */
export type FMethod = 'greenspan' | 'hyland' | 'virial' | 'none';
export function enhancement(g: GasModel, T: number, P: number, over: Over): { f: number; method: FMethod } {
  const es = over === 'ice' ? psIce(T) : psWater(T);
  if (!(P > es)) return { f: 1, method: 'none' };
  const t = T - T0;
  if (g.air) {
    const inRange = over === 'ice' ? t >= -100 && t <= 0 : t >= -50 && t <= 100;
    if (inRange && P <= GREENSPAN_PMAX) return { f: Math.max(1, fGreenspan(t, P, es, over)), method: 'greenspan' };
    if (t >= -50 && t <= 90) return { f: fVirial(T, P, es, over === 'ice' ? vIce(T) : MW / rhoLiquid(T), hylandAir(T)), method: 'hyland' };
  }
  const c: VirialSet = { Baa: Bgg(g, T), Bww: Bww(T), Baw: g.Bgw(T), k: over === 'ice' ? henryOf(g, T0) : henryOf(g, T) };
  return { f: fVirial(T, P, es, over === 'ice' ? vIce(T) : MW / rhoLiquid(T), c), method: 'virial' };
}
/** Saturation vapour pressure in the gas: f·e_s, Pa */
export const pws = (g: GasModel, T: number, P: number, over: Over = 'water') =>
  enhancement(g, T, P, over).f * (over === 'ice' ? psIce(T) : psWater(T));

// ── Dew and frost point: solve f(T_d)·e_s(T_d) = P_w ─────────────────────────────────────────────────────
function bisect(fn: (x: number) => number, lo: number, hi: number): number {
  let flo = fn(lo);
  if (!(Number.isFinite(flo) && Number.isFinite(fn(hi)))) return NaN;
  for (let i = 0; i < 200 && hi - lo > 1e-10; i++) {
    const m = (lo + hi) / 2, fm = fn(m);
    if (!Number.isFinite(fm)) return NaN;
    if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m;
  }
  return (lo + hi) / 2;
}
export const T_MIN = 173.15;                    // −100 °C
export function dewPoint(g: GasModel, Pw: number, P: number): number {
  if (!(Pw > 0 && Pw < P && Pw < PC)) return NaN;
  const hi = Math.min(TC, 2000);
  if (pws(g, T_MIN, P) > Pw) return NaN;        // below −100 °C
  return bisect((x) => pws(g, x, P, 'water') - Pw, T_MIN, hi);
}
export function frostPoint(g: GasModel, Pw: number, P: number): number {
  if (!(Pw > 0 && Pw < P)) return NaN;
  if (pws(g, T_MIN, P, 'ice') > Pw) return NaN;
  return bisect((x) => pws(g, x, P, 'ice') - Pw, T_MIN, TT);
}
/** dew point if at or above 0 °C, else frost point (Vaisala's "dew/frost point") */
export function dewFrostPoint(g: GasModel, Pw: number, P: number): number {
  const td = dewPoint(g, Pw, P);
  return td >= T0 ? td : frostPoint(g, Pw, P);
}

// ── Enthalpy ─────────────────────────────────────────────────────────────────────────────────────────────
function integrate(fn: (x: number) => number, a: number, b: number, n = 24): number {
  if (a === b) return 0;
  const h = (b - a) / n; let s = fn(a) + fn(b);
  for (let i = 1; i < n; i++) s += fn(a + i * h) * (i % 2 ? 4 : 2);
  return s * h / 3;
}
/** dry gas, J/kg, datum 0 °C (ideal gas) */
export const hGas = (g: GasModel, T: number) => integrate(g.cp, T0, T) / g.M;
/** water vapour as an ideal gas, J/kg, datum liquid water at the triple point: IAPWS-IF97 region 2 at 1 Pa
 *  (273.15–1073.15 K); outside, extended with c_p at the end of the range */
export function hVapour(T: number): number {
  const at = (x: number) => stateAt(1e-6, x).h * 1000;
  if (T < 273.15) { const c = (at(274.15) - at(273.15)); return at(273.15) + c * (T - 273.15); }
  if (T > 1073.15) { const c = (at(1073.15) - at(1072.15)); return at(1073.15) + c * (T - 1073.15); }
  return at(T);
}
/** liquid water at T (≥ 0 °C) and pressure P, IAPWS-IF97 region 1, J/kg */
export const hLiquid = (T: number, P: number) => stateAt(Math.min(100, Math.max(P, psLiquid(Math.max(T, TT)) * 1.0001) / 1e6), Math.max(T, 273.15)).h * 1000;
/** ice Ih, J/kg, same datum: IAPWS R10-06 h(273.16 K) = −333 444 J/kg; c_p linear between its tabulated 100 K and
 *  273.16 K values (866.3 and 2096.8 J/(kg·K)), integrated */
export function hIce(T: number): number {
  const a = 866.333, b = 2096.784, cp = (x: number) => a + (b - a) * (x - 100) / (TT - 100);
  return -333444.254 + (cp(T) + b) / 2 * (T - TT);
}
/** enthalpy of the humid gas per kg of dry gas, J/kg: h = h_g(T) + x·h_v(T) + h^R(T, P), with h = 0 for the dry
 *  gas at 0 °C and 1 atm (as ASHRAE and Vaisala) and for liquid water at the triple point. P = 0: ideal gas. */
export const enthalpy = (g: GasModel, T: number, x: number, P = 0) =>
  hGas(g, T) + x * hVapour(T) + (P > 0 ? hResidual(g, T, P, ywOf(g, x)) - hResidual(g, T0, 101325, 0) : 0);

// ── Mixture ──────────────────────────────────────────────────────────────────────────────────────────────
export const mixingRatio = (g: GasModel, Pw: number, P: number) => MW / g.M * Pw / (P - Pw);
export const PwFromX = (g: GasModel, x: number, P: number) => P * x / (MW / g.M + x);
/** mixture virial coefficients B (m³/mol) and C (m⁶/mol²) at water mole fraction yw. Air within −50 to 110 °C:
 *  Hyland's B_aa, C_aaa, C_aaw, C_aww, C_www with the modern B_aw and B_ww; otherwise second virial only. */
export function virialMix(g: GasModel, T: number, yw: number): { B: number; C: number } {
  const yg = 1 - yw, t = T - T0;
  const hy = g.air && t >= -50 && t <= 110 ? hylandAir(T) : undefined;
  const Baa = hy ? hy.Baa : Bgg(g, T);
  const B = yg * yg * Baa + 2 * yg * yw * g.Bgw(T) + yw * yw * Bww(T);
  const C = hy ? yg ** 3 * hy.Caaa! + 3 * yg * yg * yw * hy.Caaw! + 3 * yg * yw * yw * hy.Caww! + yw ** 3 * hy.Cwww! : 0;
  return { B, C };
}
/** compressibility factor of the humid gas, pressure series: Z = 1 + B·P/(RT) + (C − B²)·(P/RT)² */
export function Zmix(g: GasModel, T: number, P: number, Pw: number): number {
  const { B, C } = virialMix(g, T, Pw / P), r = P / (R * T);
  return 1 + B * r + (C - B * B) * r * r;
}
/** residual (real-gas) enthalpy per kg of dry gas, second virial: H^R = P·(B − T·dB/dT) per mole of mixture */
export function hResidual(g: GasModel, T: number, P: number, yw: number): number {
  const d = 0.01, B = virialMix(g, T, yw).B, dB = (virialMix(g, T + d, yw).B - virialMix(g, T - d, yw).B) / (2 * d);
  return P * (B - T * dB) / ((1 - yw) * g.M);
}
const ywOf = (g: GasModel, x: number) => x / (MW / g.M + x);

// ── Wet bulb ─────────────────────────────────────────────────────────────────────────────────────────────
export type WetMode = 'thermo' | 'psy';
/** WMO-No. 8 (2018) Annex 4.B, Assmann psychrometer: water 6.53·10⁻⁴·(1 + 0.000944·t_w) K⁻¹, ice 5.75·10⁻⁴ K⁻¹ */
export const PSY = { A: 6.53e-4, B: 0.000944, Aice: 5.75e-4 };
/** saturation mixing ratio over water (T ≥ 0 °C) or ice (below) */
const xSat = (g: GasModel, T: number, P: number) => { const e = pws(g, T, P, T >= T0 ? 'water' : 'ice'); return e < P ? mixingRatio(g, e, P) : NaN; };
const hCond = (T: number, P: number) => (T >= T0 ? hLiquid(T, P) : hIce(T));
/** mixing ratio of the gas (T, P) whose adiabatic-saturation (thermodynamic wet-bulb) temperature is Tw */
export function xFromTw(g: GasModel, T: number, P: number, Tw: number): number {
  // h(T, x) + (x_s − x)·h_c(T_w) = h(T_w, x_s); h includes the real-gas term, so solve for x by iteration
  const xs = xSat(g, Tw, P), hc = hCond(Tw, P), hs = enthalpy(g, Tw, xs, P) + hResidual(g, T0, 101325, 0), hg = hGas(g, T), hv = hVapour(T);
  let x = (hs - hg - xs * hc) / (hv - hc);
  for (let i = 0; i < 6; i++) x = (hs - hg - hResidual(g, T, P, ywOf(g, Math.max(x, 0))) - xs * hc) / (hv - hc);
  return x;
}
/** vapour pressure from a psychrometer reading (WMO coefficients) */
export function PwFromPsy(g: GasModel, T: number, P: number, Tw: number, c = PSY): number {
  const tw = Tw - T0;
  return Tw >= T0 ? pws(g, Tw, P, 'water') - c.A * (1 + c.B * tw) * P * (T - Tw) : pws(g, Tw, P, 'ice') - c.Aice * P * (T - Tw);
}
export function wetBulb(g: GasModel, T: number, P: number, Pw: number, mode: WetMode, c = PSY): number {
  // the wet bulb lies between the dew/frost point and the dry bulb: start the search just below the dew point
  const td = dewFrostPoint(g, Pw, P), lo = Number.isFinite(td) ? Math.max(T_MIN, td - 2) : T_MIN;
  if (mode === 'psy') return bisect((tw) => PwFromPsy(g, T, P, tw, c) - Pw, lo, T);
  const x = mixingRatio(g, Pw, P);
  // above the boiling point at P the wet surface cannot be hotter than (just below) boiling
  const top = psWater(Math.min(T, TC - 1)) >= P * 0.995 ? bisect((t) => psWater(t) - P * 0.995, T_MIN, Math.min(T, TC - 1)) : T;
  return bisect((tw) => xFromTw(g, T, P, tw) - x, Math.min(lo, top - 1e-6), top);
}

// ── The 13 humidity quantities ───────────────────────────────────────────────────────────────────────────
export type Known = 'RH' | 'Tdf' | 'A' | 'x' | 'Tw' | 'h' | 'RHi' | 'Td' | 'ppmv' | 'ppmvw' | 'Pw' | 'q' | 'ppmw';
export const KNOWNS: Known[] = ['RH', 'Tdf', 'A', 'x', 'Tw', 'h', 'RHi', 'Td', 'ppmv', 'ppmvw', 'Pw', 'q', 'ppmw'];
export interface Conditions { g: GasModel; T: number; P: number; wet: WetMode }
export interface Result {
  Pw: number; RH: number; RHi: number; Td: number; Tdf: number; A: number; x: number; q: number; ppmv: number; ppmvw: number; ppmw: number;
  Tw: number; h: number; Pws: number; es: number; f: number; fMethod: FMethod; Z: number; rho: number; vHumid: number; vDry: number;
}

/** water vapour partial pressure (Pa) from one known quantity (value in SI: %, K, kg/m³, kg/kg, J/kg, ppm, Pa) */
export function PwFrom(c: Conditions, k: Known, v: number): number {
  const { g, T, P } = c;
  switch (k) {
    case 'Pw': return v;
    case 'RH': return T < TC ? v / 100 * pws(g, T, P, 'water') : NaN;
    case 'RHi': return T < T0 ? v / 100 * pws(g, T, P, 'ice') : PwFrom(c, 'RH', v);
    case 'Td': return v < TC ? pws(g, v, P, 'water') : NaN;
    case 'Tdf': return v >= T0 ? pws(g, v, P, 'water') : v >= T_MIN ? pws(g, v, P, 'ice') : NaN;
    case 'x': return v >= 0 ? PwFromX(g, v, P) : NaN;
    case 'ppmw': return v >= 0 ? PwFromX(g, v / 1e6, P) : NaN;
    case 'q': return v >= 0 && v < 1 ? PwFromX(g, v / (1 - v), P) : NaN;
    case 'ppmv': return v >= 0 ? P * v / (1e6 + v) : NaN;
    case 'ppmvw': return v >= 0 && v < 1e6 ? P * v / 1e6 : NaN;
    case 'A': {                                        // A = M_w·P_w/(Z·R·T); Z depends on P_w: iterate
      let Pw = v * R * T / MW;
      for (let i = 0; i < 20; i++) Pw = v * Zmix(g, T, P, Math.min(Pw, P * 0.999)) * R * T / MW;
      return Pw;
    }
    case 'h': {
      const hv = hVapour(T), hg = hGas(g, T), h = v + hResidual(g, T0, 101325, 0);   // back to the ideal-gas datum
      let x = (h - hg) / hv;
      for (let i = 0; i < 6; i++) x = (h - hg - hResidual(g, T, P, ywOf(g, Math.max(x, 0)))) / hv;
      return x >= 0 ? PwFromX(g, x, P) : NaN;
    }
    case 'Tw': {
      if (!(v <= T)) return NaN;
      if (c.wet === 'psy') return PwFromPsy(g, T, P, v);
      const x = xFromTw(g, T, P, v);
      return x >= 0 ? PwFromX(g, x, P) : NaN;
    }
  }
}

/** all quantities from T, P and the vapour partial pressure */
export function fromPw(c: Conditions, Pw: number): Result {
  const { g, T, P, wet } = c;
  const en = T < TC ? enhancement(g, T, P, 'water') : { f: NaN, method: 'none' as FMethod };
  const es = T < TC ? psWater(T) : NaN, Pws = en.f * es;
  const x = mixingRatio(g, Pw, P);
  const Z = Zmix(g, T, P, Pw), Mmix = (Pw * MW + (P - Pw) * g.M) / P, rho = P * Mmix / (Z * R * T);
  const RH = 100 * Pw / Pws;
  const RHi = T < T0 ? 100 * Pw / pws(g, T, P, 'ice') : RH;
  return {
    Pw, RH, RHi, Td: dewPoint(g, Pw, P), Tdf: dewFrostPoint(g, Pw, P),
    A: MW * Pw / (Z * R * T), x, q: x / (1 + x), ppmv: Pw / (P - Pw) * 1e6, ppmvw: Pw / P * 1e6, ppmw: x * 1e6,
    Tw: wetBulb(g, T, P, Pw, wet), h: enthalpy(g, T, x, P), Pws, es, f: en.f, fMethod: en.method, Z, rho,
    vHumid: 1 / rho, vDry: (1 + x) / rho,
  };
}

export function solve(c: Conditions, k: Known, v: number): Result | undefined {
  const Pw = PwFrom(c, k, v);
  if (!(Pw >= 0 && Pw < c.P)) return undefined;
  return fromPw(c, Pw);
}

/** ± worst case over the corners of (T ± uT) × (known ± uV), as Vaisala shows it */
export type Spread = Partial<Record<keyof Result, number>>;
export function uncertainty(c: Conditions, k: Known, v: number, uT: number, uV: number, base: Result): Spread {
  const out: Spread = {};
  const dT = uT > 0 ? [-uT, 0, uT] : [0], dV = uV > 0 ? [-uV, 0, uV] : [0];
  for (const a of dT) for (const b of dV) {
    if (a === 0 && b === 0) continue;
    const r = solve({ ...c, T: c.T + a }, k, v + b);
    if (!r) continue;
    for (const key of Object.keys(base) as (keyof Result)[]) {
      const d = Math.abs((r[key] as number) - (base[key] as number));
      if (Number.isFinite(d)) out[key] = Math.max(out[key] ?? 0, d);
    }
  }
  return out;
}

// ── Pressure from elevation, dew point at another pressure ──────────────────────────────────────────────
/** U.S. Standard Atmosphere 1976 (= ISO 2533) troposphere, h ≤ 11 km: p = 101 325·(1 − 2.25577·10⁻⁵·h)^5.25588 Pa */
export const pFromElevation = (h: number) => 101325 * (1 - 2.25577e-5 * h) ** 5.25588;
export const elevationFromP = (p: number) => (1 - (p / 101325) ** (1 / 5.25588)) / 2.25577e-5;
/** dew/frost point after compressing or expanding the gas to P2 (same composition: P_w2 = P_w·P2/P) */
export function dewAtPressure(g: GasModel, Pw: number, P: number, P2: number) {
  const Pw2 = Pw * P2 / P;
  return { Pw2, Td: dewPoint(g, Pw2, P2), Tdf: dewFrostPoint(g, Pw2, P2) };
}

// ── Validity notes ───────────────────────────────────────────────────────────────────────────────────────
export interface Check { level: 'error' | 'warn' | 'info'; msg: string }
export function checks(c: Conditions, r: Result | undefined, Pw: number): Check[] {
  const { g, T, P } = c, out: Check[] = [];
  const t = T - T0;
  if (Pw >= P) out.push({ level: 'error', msg: 'The water vapour pressure would exceed the total pressure.' });
  if (r && r.RH > 100.0001) out.push({ level: 'error', msg: 'Above saturation (RH > 100 %): the gas cannot hold this much water vapour; it condenses.' });
  else if (r && r.RH > 99) out.push({ level: 'warn', msg: 'At or near the dew point: condensation occurs.' });
  if (r && T < T0 && r.RHi > 100.0001 && r.RH <= 100) out.push({ level: 'warn', msg: 'Above saturation over ice: frost forms.' });
  if (T >= TC) out.push({ level: 'info', msg: 'Above the critical temperature of water (373.946 °C) no saturation exists: relative humidity is not defined.' });
  else if (r && r.Pws > P) out.push({ level: 'info', msg: `The saturation vapour pressure exceeds the total pressure (liquid water would boil): RH cannot reach 100 %, at most ${(100 * P / r.Pws).toFixed(1)} % (pure steam).` });
  if (r && r.Tdf < T0 && r.Td < T0) out.push({ level: 'info', msg: 'Dew/frost point below 0 °C: the frost point (over ice) is shown.' });
  if (t < -100) out.push({ level: 'error', msg: 'Below −100 °C: outside the range of the saturation equations used.' });
  if (T > g.cpRange[1] || T < g.cpRange[0]) out.push({ level: 'warn', msg: `Outside the heat-capacity correlation of the gas (${g.cpRange[0] - T0 | 0} to ${g.cpRange[1] - T0 | 0} °C): enthalpy and wet bulb are extrapolated.` });
  if (T > 1073.15) out.push({ level: 'warn', msg: 'Above 800 °C the water-vapour enthalpy (IAPWS-IF97) is extrapolated.' });
  if (r && r.fMethod === 'virial') {
    if (g.bgwSource === 'estimate') out.push({ level: P > 3e5 ? 'warn' : 'info', msg: 'No published water–gas virial coefficient for this gas: it is estimated (generalized correlation); the enhancement factor and dew point are less certain, more so at high pressure.' });
    if (P > (g.air ? GREENSPAN_PMAX : 1e6)) out.push({ level: 'warn', msg: `Above ${g.air ? '2' : '1'} MPa the enhancement factor is less certain (no third virial coefficients${g.air ? ' outside −50 to 90 °C' : ''}): about ±0.5 % at 2 MPa, more above.` });
  }
  const Tr = T / g.crit.Tc, Pr = P / g.crit.Pc;
  if (Pr > Tr / 2) out.push({ level: 'warn', msg: `The gas is dense here (P/P_c > T/(2·T_c)): the virial (low-density) equations become inaccurate.` });
  if (g.ps && T < g.crit.Tc) { const pg = g.ps(T); if (pg > 0 && P - Pw >= pg) out.push({ level: 'error', msg: `${g.name} itself condenses at this pressure and temperature (its vapour pressure is ${(pg / 1e6).toPrecision(3)} MPa).` }); }
  return out;
}
