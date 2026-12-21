---
updated: '2026-12-21'
---
<!-- Guide for /pipe-size/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It finds the economic pipe diameter for a carbon steel and a stainless steel line from the flow, density and viscosity. The correlation (Anaya Durand et al., Chemical Engineering, May 1999) balances the cost of the pipe against the cost of pumping. The tool gives the economic inside diameter, velocity and Reynolds number, then picks the nearest standard pipe at or above that diameter (Schedule STD for carbon steel, 10S for stainless) and the next size down, each with its inside diameter and velocity.

### How to size a pipe with this tool
1. Choose whether mass flow or volume flow is given, or just type into either one. The other follows through the density.
2. Enter the density and the viscosity of the fluid at flowing conditions.
3. Read the economic inside diameter, the economic velocity and the Reynolds number for carbon steel and for stainless steel.
4. Read the standard pipe (NPS and DN) whose inside diameter is at least the economic one, and the next size down, with their velocities.
5. Check the chosen size for velocity limits and pressure drop separately, for example with the Pressure Loss: Single Phase tool.

### Worked example
The calculator opens with these values, so you can follow along:

500 000 kg/h of water (1000 kg/m³, 1 cP), so 500 m³/h.
- Carbon steel: economic inside diameter 372 mm. Next standard pipe NPS 16 STD (DN 400, 387 mm), 1.18 m/s.
- Stainless steel: economic inside diameter 218 mm. Next standard pipe NPS 10 10S (DN 250, 265 mm), 2.52 m/s.
- This is the economic optimum only: check velocity limits (erosion, noise, vibration) and the allowed pressure drop separately.

### Common questions
#### What is the economic pipe diameter?

The size at which the cost of the pipe plus the cost of pumping through it is lowest. A larger pipe costs more to buy and install but needs less pumping power.

#### Why is the stainless steel pipe smaller than the carbon steel one?

Stainless pipe costs more, so the optimum moves to a smaller diameter and a higher velocity. The correlation has separate constants for each material.

#### Does it check the velocity or the pressure drop?

No. It gives the economic optimum only. Erosion, noise, vibration and the allowed pressure drop must be checked separately. For gases, and for stainless steel in particular, it can give high velocities: 50 m³/h at 1.2 kg/m³ gives 11 m/s in carbon steel and 48 m/s in stainless.

#### Which pipe sizes and schedules are included?

Carbon steel Schedule STD (ASME B36.10M) and stainless Schedule 10S (ASME B36.19M), from NPS 1/8 to 48 (10S to NPS 30).

#### Can I use it for laminar flow?

The correlation is for turbulent flow. The tool warns when the Reynolds number is below 4000; then treat the size as a rough guide and check the pressure drop.

### Typical mistakes
- Taking the economic size as final without checking velocity and pressure drop.
- Using the density at standard conditions for a gas instead of the density at line pressure and temperature.
- Choosing the next size down to save cost without checking that its higher velocity is acceptable.
