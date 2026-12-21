---
updated: '2026-12-21'
---
<!-- Guide for /pressurization-depressurization/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It works out the depressurization (blowdown) time of a gas-filled vessel or system through a fully open control valve or restriction orifice, or the time to pressurize it from a supply at constant pressure. It also finds the valve Cv or orifice bore for a target time. The gas can be isothermal or adiabatic. Results include the mass vented, start and end flow, end gas temperature, a pressure chart and the API RP 521 depressuring check.

### How to calculate depressurization time with this tool
1. Section 1: choose Depressurize or Pressurize, and Isothermal or Adiabatic. Enter the system volume, molar mass, compressibility factor Z, the ratio of specific heats k and the gas temperature at the start. When pressurizing, also enter the supply gas temperature.
2. Section 2: enter the vessel pressure at the start and at the end, and the back pressure after the device (when pressurizing, this field becomes the supply pressure).
3. For a blowdown, enter the design pressure of the vessel. The tool gives the two API RP 521 end pressures, and a button copies either one into the end pressure.
4. Section 3: choose Control valve or Restriction orifice. For a valve, pick a Fisher valve style and size or type your own C<sub>v</sub> and x<sub>T</sub>. For an orifice, enter the bore, the pipe inside diameter and the gas viscosity.
5. Choose "Time for this device", or "Device for a target time" and enter the time to reach the end pressure.
6. Read the results in section 4. The course of the transient can be downloaded as CSV.

### Worked example
The calculator opens with these values, so you can follow along:

Isothermal depressurizing of 1767 m³ of methane (M 16, k 1.31) at 25 °C from 800 psi g to 15 psi g, through a fully open 2 in single-port globe valve (Cv 59.7, xT 0.69) to atmosphere.
- Time to reach 15 psi g: 5.38 h; mass vented 61.7 t.
- Flow at the start 39 450 kg/h (59 300 Std m³/h), at the end 1410 kg/h.
- Against the usual 15-minute target this valve is far too small. Switch "Calculate" to "Device for a target time" to get the valve or orifice that meets it.

### Common questions
#### What does API 521 say about depressuring time?

The edition cited on the page (1997) asks for the pressure to fall to 50 % of the vessel design pressure in about 15 minutes, for walls of about 25 mm or more. Where fire governs, light hydrocarbon equipment may go to 690 kPa g (100 psig) or 50 % of design, whichever is lower, in 15 minutes. The tool shows the time to both targets.

#### Isothermal or adiabatic blowdown?

A real vessel lies between the two. A slow vent over hours, with heat coming in through the walls, is close to isothermal. A fast blowdown over minutes is close to adiabatic. That case gives the lowest gas temperature, shown as the end temperature, which matters for the minimum design metal temperature. The metal stays warmer than the gas.

#### How do I size a blowdown valve or orifice for 15 minutes?

Select "Device for a target time" and enter 15 min. For a valve the tool gives the required C<sub>v</sub> and the smallest Fisher valve of the chosen style that meets the target; for an orifice it gives the required bore and β.

#### Does it include the fire case vapour?

No. Fire vapour, liquids, condensation and piping losses are not included. For fire, add the vapour load to the depressuring flow.

### Typical mistakes
- Setting the end pressure at or below the back pressure: the flow stops at the back pressure, so the time never ends.
- Taking the isothermal time and temperature for a fast blowdown, which hides the cold end temperature.
- Forgetting that the valve is assumed fully open the whole time and the back pressure stays constant.
