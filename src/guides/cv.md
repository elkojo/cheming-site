---
updated: '2026-12-21'
---
<!-- Guide for /cv/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a control valve for liquid or gas by the IEC 60534-2-1 equations, as given in the Masoneilan Control Valve Sizing Handbook. It gives the required flow coefficient C<sub>v</sub> and K<sub>v</sub>, checks for choked flow, cavitation and flashing, suggests a valve size from Fisher representative coefficients, and calculates the flow through the fully open valve for the failed-open relief case of API 521.

### How to size a control valve with this tool
1. Service: choose Liquid or Gas or vapour, and enter the mass flow and the upstream and downstream pressures.
2. For a liquid, enter the density, the vapour pressure and the critical pressure. For a gas, enter the molar mass, inlet temperature, compressibility factor Z and heat capacity ratio k.
3. Valve: pick a valve style (single-port globe, equal percentage or linear, V-notch ball or high-performance butterfly), or "Own FL and xT" to type the valve's own factors.
4. Set the design limit, the share of the rated C<sub>v</sub> the valve may use at this flow.
5. Read the required C<sub>v</sub> and K<sub>v</sub>, the flow regime and the suggested valve with its rated C<sub>v</sub>.
6. For the relief case, go to "Valve fully open (failed-open case)": enter the rated C<sub>v</sub> of the installed valve, or leave it empty to use the suggested valve, and read the maximum flow.

### Worked example
The calculator opens with these values, so you can follow along:

9000 kg/h of liquid (980 kg/m³) from 41.16 to 8.34 bar a (drop 32.8 bar) through a single-port, equal-percentage globe valve, design limit 80 % of rated Cv.
- Subcritical flow: the choked pressure drop would be 33.3 bar.
- Required Cv 1.84 (Kv 1.59).
- Suggested valve: 1/2 in globe, rated Cv 2.41, used at 76 %.
- If the valve fails open it passes 11 800 kg/h, 1.31 times the design flow.

### Common questions
#### What is the difference between Cv and Kv?

C<sub>v</sub> is the flow of 60 °F water in US gal/min at a pressure drop of 1 psi. K<sub>v</sub> is the flow of water in m³/h at 1 bar. The tool uses K<sub>v</sub> = 0.865·C<sub>v</sub>.

#### When is liquid flow through a control valve choked?

When the pressure drop reaches F<sub>L</sub>²·(p<sub>1</sub> − F<sub>F</sub>·p<sub>v</sub>). A larger drop then no longer raises the flow, and the tool sizes with the choked pressure drop. If the outlet pressure is still above the vapour pressure, the tool warns of cavitation; if it is below, of flashing, with a two-phase outlet.

#### When is gas flow choked?

When the pressure drop ratio x reaches F<sub>k</sub>·x<sub>T</sub>, with F<sub>k</sub> = k/1.40. The tool limits x to that value and shows whether the flow is choked or subcritical.

#### What share of the rated Cv should the valve use?

That is your choice in "Design limit, share of rated Cv". The page notes that 80 % leaves room for control. The tool warns when the valve runs below 10 % of its rated C<sub>v</sub>, where it may be too large to control well.

#### How do I calculate the relief load for a control valve failing open?

Take the maximum flow through the fully open valve at relieving conditions and subtract the normal outlet flow, as the notes under the failed-open section explain. Use the wide-open capacity even if limit stops are fitted. If the manual bypass is partly open in normal operation, add its flow too.

### Typical mistakes
- Using Fisher representative F<sub>L</sub>, x<sub>T</sub> and C<sub>v</sub> after the valve is chosen: the actual values depend on make, trim and travel.
- Using it for a valve smaller than the line: it assumes the valve size equals the line size (F<sub>p</sub> = 1).
- Using it for viscous liquids: fully turbulent flow is assumed, with no viscosity correction.
