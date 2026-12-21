---
updated: '2026-12-21'
---
<!-- Guide for /pressure-loss-single-phase/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator; not printed. -->

### What this calculator does
It calculates the frictional pressure drop of a liquid or a gas in a circular pipe, using the Darcy–Weisbach equation with the Colebrook–White friction factor solved exactly. You pick the pipe by nominal pipe size (NPS 1/8 to 48) and schedule after ASME B36.10M/B36.19M, or type any inside diameter, and add fittings and valves by equivalent length (Le/D). It also shows velocity, Reynolds number, flow regime, the Mach number for gas, and the API RP 14E erosional velocity.

### How to calculate pipe pressure drop with this tool
1. Pipe: choose the nominal pipe size and the schedule. To use any other bore, choose "own ID" under Schedule and type the inside diameter. The tool shows DN, wall thickness and flow area.
2. Pick a pipe material to fill in the absolute roughness ε, or type your own value.
3. Fluid: choose Liquid or Gas or vapour. Enter the mass flow and viscosity, and the density for a liquid. For a gas, enter the molar mass, compressibility factor, temperature, pressure and heat capacity ratio: the density follows from the gas law.
4. Length: enter the straight pipe length and the number of each fitting and valve. The tool adds them as an equivalent length.
5. Pressure drop: read the velocity, Reynolds number, friction factor, pressure drop and pressure drop per length.
6. Enter the API RP 14E factor C to compare the velocity with the erosional velocity, and read any warnings shown under the results.

### Worked example
The calculator opens with these values, so you can follow along:

36.5 kg/s of liquid (862.68 kg/m³, 0.6503 cP) through 100 m of 8 in Schedule 40 commercial steel pipe (inside diameter 202.7 mm), no fittings.
- Velocity 1.31 m/s; Reynolds number 352 500, turbulent.
- Darcy friction factor 0.0162 (Colebrook–White).
- Pressure drop 0.059 bar per 100 m.
- Erosional velocity 4.15 m/s (API RP 14E, C = 100), well above the actual velocity.

### Common questions
#### How is the friction factor calculated?

In turbulent and transitional flow the tool solves the Colebrook–White equation exactly. In laminar flow (Re up to 2000) it uses f = 64/Re.

#### What happens between Reynolds number 2000 and 4000?

That is the transitional range, where the friction factor is uncertain. The tool shows the turbulent (Colebrook) value, which is the higher and conservative one, and adds a warning.

#### Can I use it for gas or steam lines?

Yes, but the method treats the gas density as constant. That is fine while the pressure drop stays below about 10 % of the pressure. Above that the tool warns you: split the line into shorter sections or use a compressible-flow method. It also warns above Mach 0.3, where compressibility becomes significant.

#### What pipe roughness should I use?

The material presets are roughness values for new pipe from Moody (1944), for example 0.0457 mm for commercial steel. Corroded or lined pipe can be much rougher, so type your own ε for those.

#### What is the API RP 14E erosional velocity?

A velocity limit from v<sub>e</sub> = C/√ρ, with v<sub>e</sub> in ft/s and ρ in lb/ft³. The suggested C is 100 for continuous service, 125 for intermittent service and 150 to 200 for non-corrosive or inhibited fluids. Written for production piping, it is a rule of thumb elsewhere. The tool warns when the velocity is above it.

### Typical mistakes
- Picking a gauge unit when the pressure is absolute, or the reverse. The pressure field offers both (A) and (G) units, so choose the one that matches your number.
- Using new-pipe roughness for an old, corroded line.
- Calculating a long gas line in one piece when the pressure drop is more than about 10 % of the pressure.
