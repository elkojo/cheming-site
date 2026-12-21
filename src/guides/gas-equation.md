---
updated: '2026-12-21'
---
<!-- Guide for /gas-equation/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It applies the real gas law, p·V = n·R·T·Z, to convert a gas flow between mass flow, volumetric flow at actual conditions, molar flow and standard volumetric flow. It also gives the molar volume, density and specific volume of the gas at the stated temperature and pressure.

### How to use it
1. Under "Gas at actual conditions", enter the temperature, the pressure, the compressibility Z and the molecular weight M<sub>w</sub>.
2. Read the unit (molar) volume, the density and the specific volume.
3. Under "Flow rates", pick the given flow with the switch (Mass, Volumetric, Molar or Standard volumetric), or simply type into one flow. It turns yellow and the other three are calculated (green).
4. Under "Standard conditions", set the standard temperature and pressure your project uses.

### Worked example
The calculator opens with these values, so you can follow along:

1000 kg/h of a gas with molecular weight 50 at 100 °C and 1.01325 bar a, Z = 1.
- Molar volume 30.62 m³/kmol; density 1.633 kg/m³.
- Molar flow 20 kmol/h; actual volume flow 612.4 m³/h.
- Standard volume flow 481.1 Std m³/h at 20 °C and 1.01325 bar a.

### Common questions
#### How do I convert Nm³/h to kg/h?

Select "Standard volumetric" as the given flow, type the flow, set the standard temperature and pressure to the definition you work with and enter the molecular weight. The mass flow follows. Mass flow always needs M<sub>w</sub>.

#### What is the molar volume of an ideal gas?

At 1.01325 bar a and Z = 1: 22.414 m³/kmol at 0 °C, 23.645 at 15 °C and 24.055 at 20 °C.

#### What compressibility factor should I use?

Z = 1 is an ideal gas. For a real gas, take Z from an equation of state or a process simulator at the actual temperature and pressure. At standard conditions the tool treats the gas as ideal (Z = 1).

#### Can I enter gauge pressure?

Yes. Pick a gauge unit and the tool adds 1.01325 bar. Temperature and pressure are converted to absolute values before the calculation.

### Typical mistakes
- Comparing standard flows that use different standard conditions (for example 0 °C and 20 °C).
- Leaving Z = 1 for a gas at high pressure.
- Confusing actual volumetric flow, which changes with pressure and temperature, with standard volumetric flow, which does not.
