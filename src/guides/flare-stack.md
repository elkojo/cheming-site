---
updated: '2026-12-21'
---
<!-- Guide for /flare-stack/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes an elevated flare stack by the simple method of API RP 521 (1997). It gives the heat release, the flare tip diameter from a Mach number (or the Mach number of a given tip), the flame length and tilt in the wind, the thermal radiation at two points of interest and the stack height that keeps both within limits. It also plots radiation along grade, draws the stack to scale, and gives smokeless steam and purge gas flows.

### How to size a flare stack with this tool
1. Section 1, "Gas and heat release": enter the relief rate, gas properties at the tip, pressure drop across the tip and lower heating value.
2. Section 2, "Tip diameter": choose "From the Mach number" or "Given".
3. Section 3, "Flame": enter the design wind velocity. The tool reads the flame length (API Fig. 9) and its distortion by wind (API Fig. 10).
4. Section 4, "Radiation": choose the transmittance (Brzustowski & Sommer or τ = 1), the fraction of heat radiated F, the relative humidity and the solar radiation.
5. Section 5, "Stack height and points of interest": choose "Required" or "Given". For POI 1 (at grade under the flame) and POI 2 (any point), enter the allowed radiation, the horizontal distance from the stack and the elevation. The larger required height governs.
6. If needed, set the smokeless steam (section 7) and the purge-reduction seal and purge velocity (section 8).

### Worked example
The calculator opens with these values, so you can follow along:

209 435 kg/h of gas with M 42.08 and a lower heating value of 45 802 kJ/kg at 780 °C at the tip; wind 23 m/s; allowed radiation 4.73 kW/m² (1500 Btu/(h·ft²), solar included) at both points of interest.
- Heat release 2.66 GW (2 664 590 kW).
- Tip diameter for Mach 0.718: 657 mm, exit velocity 353 m/s. The tool notes that this is above Mach 0.5, the usual limit for low-pressure flares.
- Flame length 101 m; the wind bends it 70 m horizontally and 53 m vertically.
- With F = 0.21: point 1 at grade needs a 70.2 m stack, point 2 (77.5 m away, 32.5 m up) needs 93.0 m and governs. Stack 93 m, guyed.
- Smokeless steam, if used: 88 700 kg/h (0.42 kg per kg of gas).

### Common questions
#### What Mach number should a flare tip be designed for?

API RP 521 allows up to Mach 0.5 for peak, short, infrequent flows and 0.2 for more frequent conditions on low-pressure flares. Sonic flow may suit high-pressure flares.

#### What radiation level is allowed at grade?

API Table 8 gives 9.46 kW/m² (3 000 Btu/(h·ft²)) at design release where people have access but stay only long enough to get away. It gives 6.31 kW/m² for emergency actions of up to 1 minute, 4.73 kW/m² for several minutes and 1.58 kW/m² for continuous exposure. All include solar radiation.

#### Which fraction of heat radiated should I use?

The API Table 9 values lean to the safe side and give a somewhat taller stack. GPSA's vendor values are much lower and belong to the suppliers' own programs, so do not mix them with API's method. Steam at about 0.3 kg per kg of gas lowers F by 20 %.

#### How much steam does a smokeless flare need?

The tool uses W<sub>s</sub> = W·(0.68 − 10.8/M) (API Eq. 53). Typical rates are 0.25 to 1.0 kg per kg of gas, more for unsaturated gases. For a proprietary smokeless tip, ask the manufacturer.

#### Self-supported, guyed or derrick flare stack?

A self-supported stack is the simplest but the most expensive, and pays off up to about 60 to 90 m. A guyed stack needs its guy wires anchored about half its height away from the base. A derrick carries taller stacks, or stacks where there is no room for guy wires.

### Typical mistakes
- Leaving out the sun. The Table 8 limits are totals, so enter the solar radiation K<sub>0</sub>.
- Typing a vendor's F into the API method.
- Trusting the radiation close to the flame. The point-source model is valid from about one flame length away.
