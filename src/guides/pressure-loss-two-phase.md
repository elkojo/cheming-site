---
updated: '2026-12-21'
---
<!-- Guide for /pressure-loss-two-phase/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator; not printed. -->

### What this calculator does
It calculates the two-phase (gas-liquid) pressure drop in a circular pipe. The frictional pressure drop comes from three correlations, Friedel (1979), Chisholm–Baroczy (1973) and Lockhart–Martinelli (1949), and the tool picks one by Whalley's (1980) rule. It adds the static head in inclined lines, using the Rouhani–Axelsson void fraction, and shows the flow pattern on the Baker (1954) map. It also gives the API RP 14E erosional velocity.

### How to calculate two-phase pressure drop with this tool
1. Pipe: choose the nominal pipe size and schedule, or "own ID", and the pipe material or roughness ε.
2. Fluids: enter the mass flow, density and viscosity of the liquid and of the gas, and the surface tension.
3. Line: enter the straight pipe length, the inclination from horizontal θ (positive up, negative down) and the fittings.
4. Check "Each phase flowing alone" and "Mixture": superficial velocities, Reynolds numbers, gas mass fraction (quality), mass flux and no-slip density.
5. Pressure drop: the table lists every correlation and marks the chosen one, with the reason below it. Read the frictional pressure drop, static head and total pressure drop.
6. Flow pattern: the ring on the Baker map marks your case.

### Worked example
The calculator opens with these values, so you can follow along:

58 174 kg/h of liquid (746 kg/m³, 1.05 cP, surface tension 13.5 mN/m) and 12 260 kg/h of gas (0.9 kg/m³, 0.01 cP) in 100 m of horizontal 12 in Schedule 40 pipe.
- Quality 0.174; no-slip mixture velocity 52.7 m/s against an erosional velocity of 53.8 m/s (API RP 14E, C = 100).
- Viscosity ratio 105, below 1000, so the tool chooses Friedel: 0.250 bar per 100 m. For comparison, Chisholm–Baroczy gives 0.520 and Lockhart–Martinelli 0.278.
- Void fraction 0.73; Baker map: dispersed (spray, mist) flow.

### Common questions
#### Which two-phase pressure drop correlation should I use?

The tool follows Whalley: Friedel if the liquid-to-gas viscosity ratio is below 1000; otherwise Chisholm–Baroczy if the mass flux is at least 100 kg/(m²·s), and Lockhart–Martinelli below that. All are shown for comparison.

#### How accurate is a two-phase pressure drop calculation?

Expect ±30 to 50 %. Friedel uses smooth-tube friction factors as published, so rough pipe can give about 10 % more. The tool also warns when the mass flux is above 2000 kg/(m²·s), outside the range Whalley recommended for Friedel.

#### How is the static head calculated in two-phase flow?

From the two-phase density, which uses the Rouhani–Axelsson void fraction rather than the no-slip density, times g and the elevation change. The elevation change is the straight length times sin θ, so a downhill line gives a negative static head. For a downward line the tool also shows Friedel's down-flow multiplier.

#### Is the acceleration pressure drop included?

No. It matters only when the gas fraction changes along the line, for example by flashing.

#### What flow pattern will my line have?

The Baker map gives bubble or froth, plug, stratified, wavy, slug, annular or dispersed flow. It is for horizontal pipes and was drawn from oil-gas and air-water data in 1 to 10 in pipes, so treat the boundaries as broad bands. In inclined or vertical lines the pattern can differ.

#### How is the erosional velocity checked in two-phase lines?

By API RP 14E with the no-slip mixture density: C = 100 for continuous service, 125 intermittent, 150 to 200 for non-corrosive or inhibited service. The tool warns when the mixture velocity is above it.

### Typical mistakes
- Treating the fitting losses as accurate. They use single-phase Le/D values, which are only a rough estimate in two-phase flow.
- Reading the Baker flow pattern for a vertical line as if it were certain.
- Calculating a long line in one step when the pressure falls enough to flash liquid or expand the gas. The inputs are single values, so split the line.
