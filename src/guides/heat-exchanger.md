---
updated: '2026-12-21'
---
<!-- Guide for /heat-exchanger/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes or rates a two-stream heat exchanger: shell-and-tube, double-pipe, cross-flow and others. It solves the heat balance for one unknown, finds the LMTD and the correction factor F, builds the design overall heat transfer coefficient from a clean U and fouling (or takes a service U), and gives the required area, the number of tubes and the tube-side velocity. A live chart shows the temperature profile.

### How to size a heat exchanger with this tool
1. Choose the mode: "Sizing" to find the area, or "Rating" for an existing exchanger of known area. In sizing, pick under "Calculate" the one temperature or flow the heat balance should find.
2. Step 1, Streams: set each stream as sensible, condensing or boiling, say which stream is in the tubes, and enter temperatures, mass flows and c<sub>p</sub> or latent heat. For water and steam the properties can come from IAPWS-IF97.
3. Step 2, Heat balance: read the heat duty Q.
4. Step 3, Temperature difference: choose counter-current, co-current, shell and tube or cross-flow, and the number of shell passes. Check F and the shell passes needed for F ≥ 0.8.
5. Step 4, Overall heat-transfer coefficient: type a service U, or a clean U plus the fouling of each stream. Click a row in the tables to use it.
6. Step 5, Area and tubes: add a design margin and the tube size, then read the design area, the tubes per shell and the tube-side velocity.

### Worked example
The calculator opens with these values, so you can follow along:

Sizing a counter-current exchanger. Cold stream: 140 000 kg/h, cp 0.51 kcal/(kg·°C), from 40 to 60 °C. Hot stream: cp 0.63 kcal/(kg·°C), from 104 to 85.1 °C, its flow found from the heat balance: 119 993 kg/h.
- Duty 1661 kW; LMTD 44.6 K.
- Clean U 717 kcal/(m²·h·°C) with fouling 0.0004 (shell) and 0.0005 (tube) m²·h·°C/kcal gives a design U of 410.
- Required area 78.1 m²; 93.7 m² with a 20 % margin.
- 257 tubes of 19.05 × 2.11 mm, 6.096 m long, in one pass: tube-side velocity 1.03 m/s.

### Common questions
#### How do you calculate the LMTD correction factor F?

The tool does not read F from a chart. It finds the NTU that gives the actual effectiveness, then F = Q/(C<sub>min</sub>·NTU·LMTD). For one shell pass this matches the Bowman, Mueller and Nagle equation behind the chart in Perry. F is 1 when one stream changes phase.

#### What does F below 0.8 mean?

The arrangement is inefficient and sensitive to small deviations (Perry). Use more shell passes in series: the tool gives the minimum number.

#### What is a temperature cross?

The cold outlet is hotter than the hot outlet. Counter-current flow can handle it. A single 1-2 shell handles only a small cross, and the tool warns when the temperatures cannot be reached with the chosen shells.

#### Should I add fouling to a typical U value?

Not to the handbook values shown here: they are service values with dirt already included. Add fouling only to a clean coefficient. Tube-side fouling is referred to the outside area by d<sub>o</sub>/d<sub>i</sub> (Perry Eq. 11-2).

#### Which fluid goes in the tubes?

As a rule of thumb (Walas): corrosive, fouling, scaling and high-pressure fluids in the tubes; viscous and condensing fluids on the shell side. For water, keep at least 0.9 to 1.0 m/s in the tubes against fouling (Perry).

### Typical mistakes
- Adding fouling on top of a service U that already includes dirt.
- Using more than one tube pass but leaving the arrangement on counter-current, so F is not applied.
- Expecting the tool to size the shell, tube sheets or U-bends: it gives the area on the tube outside and the tube count only.
