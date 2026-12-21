---
updated: '2026-12-21'
---
<!-- Guide for /psv-liquid-filled-vessel/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a pressure relief valve for the external fire case of a vessel full or partly full of liquid. It finds the wetted area in the fire zone for horizontal, vertical or spherical vessels, drawn to scale, then the API RP 521 heat input with insulation credit, the relief load from the latent heat (water from IAPWS-IF97), the API 520 Part I orifice area and the API 526 valve.

### How to size a PSV for the fire case with this tool
1. Section 1, "Vessel and wetted area": choose the vessel, heads and bottom head. Enter the inside diameter, length, elevation above grade, liquid level during the fire and fire-zone height above grade.
2. Section 2, "Fire heat input": choose whether drainage and firefighting are adequate. Then set the environmental factor F: type it, click a row of the table, or choose "From insulation" and enter the conductivity and thickness.
3. Section 3, "Relieving conditions and relief load": choose "Any (type properties)" or "Water (IAPWS-IF97)". Enter the set pressure, allowable overpressure (fire) and back pressure; for other liquids also the latent heat at P₁, relieving temperature and vapour properties.
4. Section 4, "PSV sizing": choose the valve type and rupture disk, and check K<sub>d</sub>, K<sub>b</sub> and K<sub>c</sub>. The tool picks critical or subcritical flow, and the Napier equation for steam.
5. Read the required area and orifice, then choose the body material in section 5.

### Worked example
The calculator opens with these values, so you can follow along:

A bare horizontal vessel, 2.0 m inside diameter and 2.5 m tangent to tangent with 2:1 semi-ellipsoidal heads, 0.25 m above grade and full of water (level 2.0 m), with adequate drainage and fire fighting (C′ = 43 200). Set pressure 16 bar g.
- Wetted area in the fire zone 24.4 m²; heat absorbed 593 kW.
- Relieving pressure 19.36 bar g: saturation at 213.3 °C, latent heat 1886 kJ/kg (IAPWS-IF97).
- Relief load 1131 kg/h of steam; required area 108 mm² (Napier equation).
- Orifice E (126 mm²), valve body 1E2 with Class 300 × 150 flanges.

### Common questions
#### How do you calculate the wetted area for a fire case?

Count the surface wetted by the liquid up to the liquid level or the fire-zone height (7.6 m, 25 ft above grade), whichever is lower. Spheres count up to the maximum horizontal diameter or H<sub>f</sub>, whichever is greater, but not above the liquid. For columns, add the liquid held up on the trays.

#### What do C′ = 43 200 and C′ = 70 900 mean?

The constant in Q = C′·F·A′<sup>0.82</sup> (W, m²): 43 200 with adequate drainage and firefighting, 70 900 without.

#### How much credit does insulation give?

The table runs from F = 1 for a bare vessel to 0.026 for 300 mm (12 in) or more. Only fireproofing insulation counts: it must stay in place under fire-hose water, must not burn, and must stay intact at 904 °C (1 660 °F) for up to 2 hours. Water spray and depressuring earn none.

#### How is the relief load calculated?

The heat input divided by the latent heat at the relieving pressure. Near the critical point the method fails; GPSA suggests at least 110 kJ/kg when nothing better is known. For mixtures, take the conditions giving the largest vapour rate.

#### Can I use it for an atmospheric storage tank?

No. The equations are for process vessels and pressurised storage of liquefied gases; tanks at 1 barg (15 psig) or less follow API Standard 2000.

### Typical mistakes
- Using a lower level than the normal (maximum operating) level, or forgetting the tray holdup of a column.
- Taking insulation credit for ordinary insulation that a fire or a hose stream would remove.
- Using the tool for foaming or overfilled vessels: two-phase relief is not covered.
