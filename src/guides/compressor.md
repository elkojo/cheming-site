---
updated: '2026-12-21'
---
<!-- Guide for /compressor/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It works out one gas compression duty two ways at once. For a reciprocating compressor it finds the number of stages within the discharge temperature and compression ratio limits, the ratio and discharge temperature per stage, the isentropic head and the power with intercooling. For a centrifugal compressor it gives the adiabatic and polytropic head, the discharge temperature and the number of impellers. Both end with shaft power, driver input power and the minimum motor rating.

### How to calculate compressor power with this tool
1. Gas and duty: enter the suction and discharge pressure. Choose how the flow is given (suction volume, mass or standard volume) and the standard conditions.
2. Enter the molar mass, the ratio of specific heats k, the suction temperature and the compressibility at suction and discharge. The tool uses their average.
3. Reciprocating compressor: enter the discharge temperature limit, the maximum compression ratio per stage and the isentropic efficiency.
4. Centrifugal compressor: enter the polytropic efficiency and the discharge temperature limit. For the maximum head per impeller, choose Estimate (GPSA, by molar mass) or Typed.
5. Shaft power and driver: enter the mechanical efficiency for the reciprocating machine, the driver efficiency and the motor rating margin.
6. Read the stages, heads, discharge temperatures, impellers and the power table for both machines side by side.

### Worked example
The calculator opens with these values, so you can follow along:

1.02 kg/s of gas (Mw 28.97, k 1.22), that is 0.426 m³/s at suction, from 1 bar g and 20 °C to 4.9 bar g (ratio 2.94).
- Reciprocating, 80 % isentropic efficiency: one stage, discharge 98.6 °C, gas power 128 kW, shaft power 134 kW, motor at least 148 kW.
- Centrifugal, 75 % polytropic efficiency: polytropic head 10 552 m, 4 impellers, discharge 106.7 °C, gas power 141 kW, shaft power 148 kW, motor at least 163 kW.

### Common questions
#### How many stages does a reciprocating compressor need?

The fewest stages that keep both the actual discharge temperature and the ratio per stage within your limits, with equal ratios per stage and intercooling back to the suction temperature. The tool shows the stage count each limit needs and takes the larger.

#### What is the maximum discharge temperature for a reciprocating compressor?

API 618 allows at most 150 °C predicted discharge temperature, and 135 °C for hydrogen-rich gas (molar mass 12 or less). The tool warns when a hydrogen-rich gas has a higher limit.

#### What is the difference between polytropic and adiabatic head?

Adiabatic (isentropic) head is for ideal, loss-free compression. Polytropic head describes the real path with the polytropic efficiency. The tool gives both and the equivalent isentropic efficiency that links them.

#### How many impellers does a centrifugal compressor need?

The polytropic head divided by the maximum head per impeller, rounded up. The GPSA estimate gives about 3 000 to 3 400 m per impeller. Branan quotes at most about eight impellers per casing, and the tool warns above eight.

#### How big should the compressor motor be?

API 618 asks for a motor nameplate of at least 110 % of the greatest power required, including gear and coupling losses. The margin is an input, so you can set your own.

#### How accurate is this compressor calculation?

It uses ideal-gas relations with an average compressibility, so the results are study estimates. For strongly non-ideal gases, at high pressure or near saturation, use an enthalpy-entropy chart or an equation of state. Vendor data govern.

### Typical mistakes
- Entering gauge pressure in an absolute unit: pressures are absolute unless the unit says (G).
- Keeping the default efficiencies once the vendor's figures are known.
- Forgetting the intercooler pressure drop, which is not included and raises the ratios slightly.
