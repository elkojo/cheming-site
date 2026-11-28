// Acceptance tests for the native Humidity tool (new tool, 2026-11-28; inspiration: Vaisala Humidity Calculator).
// 1. Published verification values: IAPWS SR1-86, R14-08(2011) Table 3, G7-04 Table 6; Harvey & Lemmon 2004 Table 5;
//    first-principles water–gas B₁₂ tables (Harvey & Huang 2007, Wheatley & Harvey 2011, Akin-Ojo et al. 2006,
//    Hodges et al. 2004).
// 2. Enhancement factor: Greenspan/Hardy as in Vaisala's eBook (f(20 °C, 1 MPa) = 1.0307); Hyland's Eq. A-4 with
//    his own coefficients reproduces it (Greenspan's fit), so air is continuous at 2 MPa.
// 3. Vaisala's online defaults (23 °C, 1013.25 hPa, 50 %rh) and eBook examples.
// 4. Independent: CoolProp HAPropsSI (ASHRAE RP-1485 humid-air model) for air.
// 5. Round trips: every known quantity gives back the same state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, Bww, henryK, Bgen, WATER_CRIT, KIJ_WATER, gasFromCompound } from '../src/lib/calc/humidity-gases.ts';
import {
  psLiquid, psIce, psWater, enhancement, fVirial, hylandAir, rhoLiquid, MW, T0, solve, KNOWNS, PwFrom, dewPoint, frostPoint,
  mixingRatio, PwFromPsy, wetBulb, pFromElevation, elevationFromP, dewAtPressure, uncertainty, enthalpy, hVapour, checks, fromPw, type Known,
} from '../src/lib/calc/humidity.ts';
import { psat } from '../src/lib/calc/if97.ts';

const close = (got: number, want: number, tol: number, what = '', abs = false) =>
  assert.ok(Math.abs(got - want) <= (abs ? tol : tol * Math.abs(want)), `${what}: got ${got}, want ${want}`);
const gas = (id: string) => PRESETS.find((g) => g.id === id)!;
const air = gas('air');
const K = (c: number) => c + T0;

test('saturation pressures: IAPWS SR1-86 and R14-08(2011)', () => {
  close(psLiquid(373.1243), 101325, 2e-5, 'normal boiling point');
  for (const T of [273.16, 300, 373.15, 450, 550, 640]) close(psLiquid(T), psat(T) * 1e6, 2e-4, `vs IF97 at ${T} K`);
  close(psIce(230), 8.94735e-6 * 1e6, 1e-6, 'R14 Table 3: 230 K');
  close(psIce(273.16), 611.657, 1e-9, 'triple point');
  close(psWater(273.15), 611.2, 2e-3, 'supercooled side continuous');
  close(psWater(253.15), 125.4, 0.01, 'supercooled −20 °C (Sonntag)');
});

test('virial coefficients and Henry constants against published tables', () => {
  for (const [T, B] of [[300, -1163.0], [400, -351.11], [500, -171.97], [1000, -22.22]]) close(Bww(T) * 1e6, B, 2e-4, `Harvey & Lemmon B_ww ${T} K`);
  for (const [T, B] of [[300, -29.57], [400, -10.08], [1000, 17.07]]) close(air.Bgw(T) * 1e6, B, 0.02, `Harvey & Huang B_aw ${T} K`, true);
  for (const [T, B] of [[300, -179.8], [500, -46.9], [1000, 4.8]]) close(gas('CO2').Bgw(T) * 1e6, B, 0.1, `Wheatley & Harvey CO2 ${T} K`, true);
  for (const [T, B] of [[298.15, -46.90], [373.15, -26.54], [523.16, -5.95]]) close(gas('CH4').Bgw(T) * 1e6, B, 0.15, `Akin-Ojo CH4 ${T} K`, true);
  for (const [T, B] of [[300, -3.61], [500, 7.62], [1000, 13.91]]) close(gas('H2').Bgw(T) * 1e6, B, 0.02, `Hodges H2 ${T} K`, true);
  const lnk = (id: string, T: number) => { const h = (gas(id) as { henry: [number, number, number, number, number] }).henry; return Math.log(henryK(h, T, psLiquid) / 1e9); };
  for (const [id, v300, v400] of [['N2', 2.1716, 2.3509], ['CO2', -1.7508, -0.5450], ['SF6', 3.1445, 3.6919], ['H2', 1.9702, 1.8464]] as const) {
    close(lnk(id, 300), v300, 2e-4, `G7-04 ${id} 300 K`, true); close(lnk(id, 400), v400, 2e-4, `G7-04 ${id} 400 K`, true);
  }
  // the generalized estimate with the fitted k_ij stays within ±70 cm³/mol of the published values (CO₂ worst)
  for (const id of ['N2', 'O2', 'Ar', 'CO2', 'CH4']) for (const T of [260, 300, 400]) {
    const g = gas(id); close(Bgen(T, WATER_CRIT, g.crit, KIJ_WATER) * 1e6, g.Bgw(T) * 1e6, 70, `estimate ${id} ${T} K`, true);
  }
});

test('enhancement factor: Greenspan/Hardy (Vaisala) and Hyland A-4 agree; continuous at 2 MPa', () => {
  close(enhancement(air, K(20), 1e6, 'water').f, 1.0307, 1e-4, 'eBook example f(20 °C, 10 bar)', true);
  for (const t of [0.01, 20, 50, 90]) for (const P of [2e5, 1e6, 2e6]) {
    const T = K(t), es = psWater(T);
    const g = enhancement(air, T, P, 'water').f, h = fVirial(T, P, es, MW / rhoLiquid(T), hylandAir(T));
    close(h, g, 2e-4, `Hyland A-4 vs Greenspan ${t} °C ${P / 1e6} MPa`);
  }
  const below = enhancement(air, K(40), 2e6, 'water'), above = enhancement(air, K(40), 2.0001e6, 'water');
  assert.equal(below.method, 'greenspan'); assert.equal(above.method, 'hyland');
  close(above.f, below.f, 2e-4, 'step at 2 MPa');
  assert.equal(enhancement(air, K(20), 2000, 'water').method, 'none');   // below e_s: no enhancement
});

test('Vaisala online defaults: air, 23 °C, 1013.25 hPa, 50 %rh', () => {
  const r = solve({ g: air, T: K(23), P: 101325, wet: 'psy' }, 'RH', 50)!;
  close(r.Pw, 1411.2146, 5e-5, 'P_w 14.1121 hPa (IAPWS vs Sonntag e_s)');
  close(r.Pws, 2822.43, 5e-5, 'P_ws 28.2243 hPa');
  close(r.Td - T0, 12.0323, 2e-3, 'dew point', true);
  close(r.ppmv, 14124.3, 1e-4, 'ppmv dry');
  close(r.ppmvw, 13927.6, 1e-4, 'ppmv wet');
  close(r.x * 1000, 8.78510, 3e-4, 'mixing ratio (M_air 28.9586 vs 28.96443)');
  close(r.A * 1000, 10.3250, 5e-4, 'absolute humidity (real gas Z vs ideal)');
  close(r.rho, 1.18561, 5e-4, 'density (real gas)');
  close(r.h / 1000, 45.4813, 2e-3, 'enthalpy (IAPWS vapour vs 1.84/2501)');
  // wet bulb: Vaisala's psychrometer coefficients reproduce its 16.3422 °C
  const tw = wetBulb(air, K(23), 101325, r.Pw, 'psy', { A: 6.62e-4, B: 0.00115, Aice: 5.75e-4 });
  close(tw - T0, 16.3422, 2e-3, 'Vaisala psychrometer wet bulb', true);
  const u = uncertainty({ g: air, T: K(23), P: 101325, wet: 'psy' }, 'RH', 50, 0, 5, r);
  close(u.Td!, 1.6, 0.05, '± dew point for ±5 %rh', true);
  close(u.A! * 1000, 1.0, 0.05, '± absolute humidity', true);
});

test('Vaisala eBook examples', () => {
  // the eBook takes RH = 233.92/2339.25 = 10 % (without f) and then iterates with f, so its answer belongs to
  // P_w = 10 % of P_ws(20 °C) = 234.9 Pa, the value its iteration table ends at
  const Pw10 = 0.1 * psLiquid(K(20)) * enhancement(air, K(20), 101325, 'water').f;
  close(Pw10, 234.9, 5e-4, 'P_w at the end of the eBook iteration');
  close(dewPoint(air, Pw10, 101325) - T0, -12.540, 0.005, 'dew point (10 %rh at 20 °C)', true);
  close(frostPoint(air, Pw10, 101325) - T0, -11.18, 0.01, 'frost point', true);
  close(mixingRatio(air, 23703.69, 101325) * 1000, 189.93, 5e-4, 'mixing ratio 80 °C 50 %');
  close(MW * 1871.51 / (8.314462618 * 293.15) * 1000, 13.8, 0.005, 'absolute humidity (ideal)');
  close(enthalpy(air, K(80), 0.19) / 1000, 584, 0.005, 'enthalpy x = 190 g/kg, 80 °C');
  const Pw = 0.1 * psLiquid(K(20)) * enhancement(air, K(20), 101325, 'water').f;
  const tw = wetBulb(air, K(20), 101325, Pw, 'psy', { A: 6.62e-4, B: 0.00115, Aice: 5.75e-4 });
  close(tw - T0, 7.8, 0.05, 'eBook wet bulb 20 °C 10 %rh', true);
});

test('independent check: CoolProp HAPropsSI (ASHRAE RP-1485) for air', () => {
  // over water above 0 °C; at −20 °C CoolProp's RH and dew point are over ice → compare with RHi and frost point
  const ref = [
    { t: 23, P: 101325, R: 50, W: 0.008785815, Tdp: 12.03092, Twb: 16.2402, Vda: 0.8504856, H: 45475.8 },
    { t: 60, P: 1e6, R: 30, W: 0.003845177, Tdp: 36.07804, Twb: 50.21799, Vda: 0.0961588, H: 68810.3 },
    { t: 90, P: 101325, R: 20, W: 0.10048251, Tdp: 52.57209, Twb: 55.4123, Vda: 1.1944885, H: 358685.1 },
    { t: 5, P: 5e5, R: 90, W: 0.00099578, Tdp: 3.49607, Twb: 4.77168, Vda: 0.1595194, H: 6472.8 },
    { t: 35, P: 101325, R: 40, W: 0.014200454, Tdp: 19.39137, Twb: 23.93028, Vda: 0.8926173, H: 71637.7 },
    { t: -20, P: 101325, R: 80, W: 0.000509723, Tdp: -22.30463, Twb: -20.30724, Vda: 0.7170835, H: -18855.9, ice: true },
  ];
  for (const c of ref) {
    const r = solve({ g: air, T: K(c.t), P: c.P, wet: 'thermo' }, c.ice ? 'RHi' : 'RH', c.R)!;
    close(r.x, c.W, 6e-4, `W ${c.t} °C`);
    close((c.ice ? r.Tdf : r.Td) - T0, c.Tdp, 0.01, `dew/frost point ${c.t} °C`, true);
    close(r.Tw - T0, c.Twb, 0.03, `wet bulb ${c.t} °C`, true);
    close(r.vDry, c.Vda, 6e-4, `v per kg dry air ${c.t} °C`);
    close(r.h, c.H, 120, `enthalpy ${c.t} °C (same datum: dry air 0 °C 1 atm, liquid water at the triple point)`, true);
  }
});

test('every known quantity round-trips, for every preset gas', () => {
  for (const g of PRESETS) for (const wet of ['thermo', 'psy'] as const) {
    const c = { g, T: K(35), P: 2e5, wet };
    const base = solve(c, 'RH', 40)!;
    for (const k of KNOWNS as Known[]) {
      const back = PwFrom(c, k, base[k]);
      close(back, base.Pw, 1e-6, `${g.id} ${wet} ${k}`);
    }
  }
  const sub = solve({ g: air, T: K(-15), P: 101325, wet: 'thermo' }, 'RHi', 70)!;
  for (const k of KNOWNS as Known[]) close(PwFrom({ g: air, T: K(-15), P: 101325, wet: 'thermo' }, k, sub[k]), sub.Pw, 1e-6, `below 0 °C ${k}`);
});

test('other gases: physically sensible enhancement factors and results', () => {
  const at = (id: string) => enhancement(gas(id), K(25), 101325, 'water').f;
  assert.ok(at('CO2') > at('air') && at('air') > at('H2'), 'CO2 enhances most, H2 least');
  for (const g of PRESETS) { const f = enhancement(g, K(25), 101325, 'water').f; assert.ok(f > 1 && f < 1.02, `${g.id} f = ${f}`); }
  const r = solve({ g: gas('H2'), T: K(23), P: 101325, wet: 'thermo' }, 'RH', 50)!;
  close(r.x / solve({ g: air, T: K(23), P: 101325, wet: 'thermo' }, 'RH', 50)!.x, 28.9586 / 2.01588, 0.005, 'mixing ratio ∝ 1/M');
  const methanol = gasFromCompound('Methanol');
  assert.ok(methanol && methanol.bgwSource === 'estimate', 'any compound of the Properties list');
});

test('enthalpy, elevation, pressure dew point, checks', () => {
  close(hVapour(T0) / 1000, 2500.9, 5e-4, 'h_v(0 °C) ≈ 2501 kJ/kg');
  close(pFromElevation(1000), 89874.6, 2e-4, 'standard atmosphere 1000 m');
  close(elevationFromP(pFromElevation(2500)), 2500, 1e-9, 'inverse');
  const r = solve({ g: air, T: K(25), P: 8e5, wet: 'thermo' }, 'Td', K(3))!;
  const d = dewAtPressure(air, r.Pw, 8e5, 101325);
  assert.ok(d.Tdf < K(-20) && d.Tdf > K(-25), `instrument air 3 °C at 7 bar g → about −22 °C at 1 atm: ${d.Tdf - T0}`);
  close(dewAtPressure(air, r.Pw, 8e5, 8e5).Td, r.Td, 1e-9, 'same pressure, same dew point');
  const over = fromPw({ g: air, T: K(20), P: 101325, wet: 'thermo' }, 3000);
  assert.ok(checks({ g: air, T: K(20), P: 101325, wet: 'thermo' }, over, 3000).some((c) => c.level === 'error'), 'RH > 100 % is flagged');
  const co2 = gas('CO2');
  assert.ok(checks({ g: co2, T: K(20), P: 7e6, wet: 'thermo' }, undefined, 1000).some((c) => c.msg.includes('condenses')), 'CO₂ liquefies at 20 °C, 70 bar');
});
