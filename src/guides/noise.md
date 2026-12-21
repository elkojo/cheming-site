---
updated: '2026-12-21'
---
<!-- Guide for /noise/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It estimates the noise of a relief valve or vent discharging to atmosphere by API RP 521 (1997) 5.4.4.3. It gives the sound pressure level at 30 m from the point of discharge, the level at any distance with spherical or hemispherical spreading, the distance at which the level falls to a value you choose, and the combined level of several sources at one point. For steam it takes the ratio of specific heats from IAPWS-IF97. The EU noise exposure limits are shown for reference.

### How to calculate relief valve noise with this tool
1. Section 1, "Gas": choose "Typed" or "Steam (IAPWS-IF97)". Enter the ratio of specific heats, the gas temperature at the valve and the molar mass. The tool gives the speed of sound.
2. Section 2, "Discharge and level at 30 m": enter the pressure upstream of the valve (restriction), the pressure downstream while relieving and the mass flow. The tool reads API Fig. 23 at the pressure ratio and gives the level at 30 m.
3. Section 3, "At a distance": choose the spreading and enter the distance from the point of discharge. Enter a level of interest to get the distance where the noise falls to it.
4. Section 4, "Several sources at one point": add up to three other levels.
5. Section 5: compare the result with the EU exposure limits, as a first indication only.

### Worked example
The calculator opens with these values, so you can follow along:

Steam (k 1.29, M 18.015) at 370 °C relieves 500 kg/s from 12 atm a to atmosphere.
- Sound pressure level 136.3 dB at 30 m from the discharge.
- 105.8 dB at 1 km; the level falls to 85 dB only at 11.0 km (spherical spreading).
- The pressure ratio of 12 lies outside API Fig. 23 (1.5 to 10), so the tool extends the line and says so. Above a ratio of about 3 the level hardly changes.

### Common questions
#### How loud is a relief valve venting to atmosphere?

It depends on the mass flow, the speed of sound and the pressure ratio across the valve. In API's example a pressure ratio of 3 gives 114 dB at 30 m.

#### How does noise decrease with distance?

The level falls by 20·log(r/30 m). Add 3 dB for hemispherical spreading when the distance is much larger than the height of the vent above ground. Beyond about 305 m (1 000 ft) the air absorbs some sound, which the tool does not include.

#### Why does a higher pressure ratio hardly change the level?

Above a pressure ratio of about 3 the flow is choked and the curve of API Fig. 23 is almost flat. The chart covers ratios of 1.5 to 10; outside that the lines are extended and the tool warns.

#### How do you add the noise of two relief valves?

As energies, not as decibels: two equal sources give 3 dB more than one. API RP 521 asks for the combined effect where two or more valves can discharge at the same time.

#### Is the result the same as a dB(A) limit?

No. API's levels are overall sound pressure levels, not A-weighted daily exposures. An A-weighted level needs the spectrum, and local regulations or environmental limits may govern.

#### How can a noisy relief valve be made quieter?

Per API, insulating the valve body and about five pipe diameters of the downstream pipe reduces the noise.

### Typical mistakes
- Mixing gauge and absolute pressure. Pick the right unit for the upstream pressure; the tool converts it.
- Forgetting other valves that can lift at the same time.
- Reading the EU limits as a pass or fail for an overall level in dB.
