---
updated: '2026-12-21'
---
<!-- Guide for /properties/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It looks up the physical properties of 469 pure components by name, formula or CAS number: molar mass, freezing and normal boiling point, heat of vaporization, heats and Gibbs energy of formation, critical temperature, pressure and volume, acentric factor and dipole moment. At a temperature you choose it also gives the ideal-gas heat capacity, vapour pressure, liquid density and liquid viscosity. Every value names its source.

### How to use it
1. Type part of the name, the formula or the CAS number in "Search by name, formula or CAS number" and pick the component from the list.
2. Read the constants. Change the unit of any row with its unit list.
3. Enter the reference temperature T for the temperature-dependent properties.
4. Check the source of each value, and the range of the equation shown under it.

### Worked example
The calculator opens with these values, so you can follow along:

Methane (CH4, CAS 74-82-8):
- Molar mass 16.04 kg/kmol; normal boiling point −161.5 °C; heat of vaporization at the boiling point 510.5 kJ/kg.
- Critical temperature −82.6 °C, critical pressure 45.39 atm a, acentric factor 0.0114.
- At −170 °C: vapour pressure 0.467 atm a, liquid density 434.9 kg/m³, liquid viscosity 0.144 cP.

### Common questions
#### Where do the property values come from?

From evaluated data where it exists. For the critical point, CoolProp is the first choice (96 fluids with a reference equation of state), then the IUPAC reviews. Liquid density and viscosity come first from Perry's Handbook (DIPPR equations). The 1977 data bank of Reid, Prausnitz and Sherwood is used only where no newer value exists. Hover over a source for the full reference.

#### Why is a value shown in orange?

The temperature is outside the range the equation was fitted to. The number is an extrapolation and may be far off.

#### What reference state do the heats of formation use?

Ideal gas at 25 °C and 1 bar, from the elements in their standard states.

#### Why is a value missing?

A dash in place of a value means no reliable value was found for that property.

### Typical mistakes
- Using liquid density or viscosity outside the fitted range (shown in orange). Liquid properties are at saturation.
- Mixing per-mass and per-mole units: per-mass values are the per-mole values divided by the molar mass.
- Mixing calories: the tool uses the International Table calorie (4.1868 J), not the thermochemical one (4.184 J).
