---
updated: '2026-12-21'
---
<!-- Guide for /psv-gas-filled-vessel/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a pressure relief valve for the external fire case of a vessel that holds only gas or vapour, so the wall is unwetted. It finds the exposed area in the fire zone for a horizontal, vertical or spherical vessel, drawn to scale, then applies the API RP 521 unwetted-vessel method: gas temperature at relieving pressure, the coefficient F′, the required effective area and the relief load. It picks the smallest API 526 orifice letter and the valve body for your body material.

### How to size a PSV for a gas-filled vessel in a fire
1. Section 1, "Vessel and exposed area": choose the vessel, the heads and whether the bottom head is exposed or inside a skirt. Enter the inside diameter, length, elevation above grade and fire-zone height above grade.
2. Section 2, "Relieving conditions": enter the set pressure, allowable overpressure (fire), back pressure, and the normal operating pressure and temperature. The tool heats the gas at constant volume to find T<sub>1</sub>.
3. Section 3: enter the molar mass, compressibility factor, ratio of specific heats and maximum wall temperature.
4. Section 4, "PSV sizing": choose the valve type, the rupture disk arrangement and how F′ is found ("From the wall temperature" or "Unknown: 0.045"). Check K<sub>d</sub>, K<sub>b</sub> and K<sub>c</sub>.
5. Read the required area and the API 526 orifice, then choose the body material in section 5.

### Worked example
The calculator opens with these values, so you can follow along:

A vertical vessel, 5.0 m inside diameter and 15.0 m tangent to tangent with hemispherical heads, stands with its bottom tangent line 10.0 m above grade. Only the lowest 0.12 m of the bottom head lies in the 7.62 m fire zone. Gas M 19.7, k 1.143, set pressure 10 bar g, normal operation 5 bar g and 90 °C.
- Exposed area 1.88 m² of the vessel's 314 m².
- Relieving pressure 12.1 bar g; gas temperature at relief 519 °C; wall temperature 593 °C.
- Relief load 8.5 kg/h.
- F′ from the wall temperature is 0.0018, below the API minimum of 0.01, so the minimum is used: required area 9.49 mm², orifice D (71.0 mm²).
- At 519 °C (966 °F) API 526 lists no carbon steel spring-loaded valve, and the tool says to choose Cr-Mo or stainless steel.

### Common questions
#### How is the fire case different for a vessel with no liquid?

With liquid inside, the fire boils it and that vapour is the relief load. With gas only, nothing cools the wall, so API RP 521 sizes the valve from the exposed area and F′ instead of a heat input and a latent heat. For a vessel with liquid, use PSV: Liquid Filled Vessel.

#### What wall temperature should I use?

API recommends 593 °C (1 100 °F) for usual carbon steel plate. For alloys, choose a value that suits the metal.

#### What is F′ and why does it have a minimum?

F′ combines the gas properties, the discharge coefficient and the wall and gas temperatures. API recommends a minimum of 0.01, or 0.045 when the minimum value is unknown. With the minimum applied the valve passes more (W<sub>A</sub>) than the gas the fire generates; without it both are equal.

#### Which relief load goes to the flare?

The relief load W in section 3, which is the gas actually expanded by the fire heat. Use it for the flare and the knock-out drum.

#### What if the gas already reaches the wall temperature?

Then the equations do not apply and a relief valve alone does not protect the vessel. Consider depressuring, water spray, fireproofing or earth cover (API RP 521 3.15.4).

### Typical mistakes
- Measuring the elevation from the wrong point: horizontal vessels and spheres to the bottom, vertical vessels to the bottom tangent line or bottom of the head, as selected.
- Ignoring the back-pressure warning. API Eq. 5 assumes critical flow; above P<sub>cf</sub>, check the valve with the subcritical equations in the PSV tool.
- Applying it to an insulated or heavy vessel. The method assumes a bare vessel whose wall stores no heat; otherwise model the heat-up over time instead.
