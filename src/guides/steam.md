---
updated: '2026-12-21'
---
<!-- Guide for /steam/ (draft 2026-12-16, awaiting owner review). Rendered below the calculator. -->

### What this calculator does
It is a steam table calculator based on IAPWS-IF97. For saturated water and steam it gives the properties from either the pressure or the temperature; for subcooled (compressed) water and superheated steam it takes both. Results include density, specific volume, enthalpy, internal energy, entropy, c<sub>p</sub> and c<sub>v</sub>, the isentropic coefficient, compressibility, expansion coefficient, viscosity (IAPWS 2008) and thermal conductivity (IAPWS 2011), with the latent heat of evaporation on the saturation line.

### How to look up steam properties with this tool
1. Pick the units in the right-hand column. Pressure can be absolute (A) or gauge (G).
2. Saturated state: choose "Pressure" or "Temperature" under "Given", or simply type into one of them. The typed value becomes the input (yellow) and the other is calculated (green).
3. Read the water, steam and evaporation columns. Evaporation is steam minus water, so Δh is the latent heat.
4. Subcooled water or superheated steam: in the second section enter both the pressure and the temperature.
5. Read the state, the saturation temperature at that pressure, the superheat (+) or subcooling (−), and the properties.

### Worked example
The calculator opens with these values, so you can follow along:

Saturated water and steam at 0 bar g (1.01325 bar a):
- Saturation temperature 99.97 °C.
- Density: water 958.4 kg/m³, steam 0.598 kg/m³.
- Enthalpy: water 419.0 kJ/kg, steam 2675.5 kJ/kg, latent heat 2256.5 kJ/kg.
- Viscosity: water 0.282 cP, steam 0.0122 cP.

### Common questions
#### How do I find the saturation temperature of steam at a given pressure?

In "Saturated water and steam", type the pressure. The saturation temperature is calculated next to it. It works the other way too: type a temperature to get the saturation pressure.

#### How do I find the latent heat of steam?

Read Δh in the "Evaporation" column of the saturated section, at the pressure or temperature you typed.

#### What is the range of the calculator?

Saturation: from the triple point, 0.00611657 bar a (0.01 °C), to the critical point, 220.64 bar a (373.946 °C). Subcooled water and superheated steam: 0 to 800 °C, up to 1000 bar a. Above both the critical pressure and the critical temperature, the state is shown as supercritical fluid.

#### Can I enter gauge pressure?

Yes. Choose a unit marked (G); the tool adds 1.01325 bar to get the absolute pressure that IAPWS-IF97 uses.

#### Why does the second section show water when I type the saturation point?

A state exactly on the saturation line could be water, steam or a mixture of both. There the second section shows the water side; use the saturated section to see both phases.

#### How accurate is it?

The code was checked against all coefficients and verification values of the IAPWS release, and against an independent implementation (the iapws Python package), with which it agrees within 10<sup>−9</sup> on 314 states.

### Typical mistakes
- Typing a gauge pressure with an absolute unit selected, or the reverse.
- Using the subcooled or superheated section for a wet (two-phase) state: wet steam lies on the saturation line, so use the saturated values.
- Entering a state above 800 °C or 1000 bar a, which is outside the range of the tool.
