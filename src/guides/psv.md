---
updated: '2026-12-21'
---
<!-- Guide for /psv/ (owner-approved 2026-12-16, from Cheming/SEO-tool-guides_R00.md). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a pressure relief valve for up to eight relief cases at once, using the API 520 Part I equations for vapour, liquid, steam and two-phase flow. Each case gives a required effective area. The case that needs the largest area governs, and the tool picks the smallest API 526 orifice letter and valve body that covers it. For a valve discharging to atmosphere it also gives the reaction force (API 520 Part II).

### How to size a PSV with this tool
1. Choose the device (valve, valve with a rupture disk upstream, or rupture disk alone) and the valve type (conventional, balanced bellows or pilot-operated).
2. Enter the set pressure and the MAWP. Leave MAWP green to use the set pressure.
3. Add one case per relief scenario, for example blocked outlet or external fire. For each: the phase at the valve inlet, the relief rate, the relieving temperature, the total back pressure and the fluid properties the phase needs.
4. Check the allowable accumulation per case: 10 % for a single valve, 16 % with several valves, 21 % for fire.
5. Read the required area per case, the governing case, the orifice letter and the valve body for your body material.

### Worked example
The calculator opens with these values, so you can follow along:

Two cases on one balanced-bellows valve, certified, set pressure and MAWP 27.7 bar g:
- External fire: 35 000 kg/h of vapour (M 106.1, k 1.1, Z 1) at 326 °C with 21 % accumulation. Relieving pressure 33.5 bar g, critical flow, required area 1.544 in².
- Blocked outlet: 15 000 kg/h of liquid (997 kg/m³, 1.5 cP) with 10 % accumulation. Relieving pressure 30.5 bar g, required area 0.128 in².

The fire case governs: orifice K (1.838 in², 84 % used), valve body 3K4 with Class 300 × 150 flanges.

### Common questions
#### What is the governing case?

The case that needs the largest relief area. One valve, or one set of valves, must handle every case, so it is sized for that one.

#### Conventional, balanced bellows or pilot-operated?

The difference is how back pressure affects them. In a conventional valve, back pressure acts against the opening force, so its built-up back pressure should stay within the allowable overpressure. A balanced bellows valve tolerates more, with the capacity reduced by the K<sub>b</sub> (vapour) or K<sub>w</sub> (liquid) factor. The manufacturer sets the bellows limit.

#### Certified or not certified liquid capacity?

Valves certified for liquid use K<sub>d</sub> = 0.65 at the actual overpressure. Older valves that are not certified for liquid are sized at 25 % overpressure with K<sub>d</sub> = 0.62 and the K<sub>p</sub> correction.

#### Why does a viscous liquid change the orifice?

The viscosity correction K<sub>v</sub> depends on the Reynolds number in the chosen orifice. The tool repeats the check with the next larger orifice until the area fits.

#### How is two-phase relief sized?

By the omega method (Leung, API 520 Part I Appendix D). No relief valve is capacity-certified for two-phase flow. The older approach, adding a vapour area to a liquid area, is shown for comparison only: it is not an API method and can undersize flashing flow.

#### Which discharge coefficient should I use?

The preliminary values are 0.975 for vapour and steam, 0.65 or 0.62 for liquid, and 0.85 for two-phase. Once the valve is chosen, type the manufacturer's certified K<sub>d</sub>.

### Typical mistakes
- Using gauge pressure where the equation needs absolute pressure. The tool converts if you pick the right unit.
- Leaving the back pressure at zero for a valve that discharges into a flare header.
- Using fire-case accumulation (21 %) for a non-fire case.
