---
updated: '2026-12-21'
---
<!-- Guide for /ro/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a square-edged restriction orifice (the bore for a given flow) or rates one (the flow through a given bore) for vapour, gas or liquid. Unchoked flow follows ISO 5167-2 with flange taps and the Reader-Harris/Gallagher discharge coefficient. Critical gas flow follows Perry's Handbook, and choked liquid flow is checked against the vapour pressure. The tool also gives the vena contracta pressure, the pressure recovery, downstream velocity and Mach number, and the C<sub>v</sub> a control valve would need for the same service.

### How to size a restriction orifice with this tool
1. Mode: choose "Orifice diameter (sizing)" or "Flow rate (rating)", and Vapour or gas or Liquid.
2. Orifice and pipe: enter the mass flow (sizing) or the bore diameter (rating). Pick the nominal line size and schedule, or "own ID" to type the pipe inside diameter.
3. Service: enter the upstream pressure and the recovered downstream pressure, then the fluid properties: molar mass, Z, temperature and isentropic exponent for a gas, or the density and vapour pressure for a liquid, and the viscosity.
4. Read the bore or the flow, β, the discharge coefficient, the flow regime and the Reynolds numbers.
5. Check "Vena contracta and pressure recovery" for the tap differential, the downstream velocity and the Mach number.
6. If you want to compare with a valve, the "Equivalent control-valve Cv" section gives the C<sub>v</sub> for the same flow and pressures.

### Worked example
The calculator opens with these values, so you can follow along:

Sizing for 500 kg/h of steam at 12 bar a and 370 °C let down to 1.5 bar a in a 3 in Schedule 40 line (inside diameter 77.9 mm).
- Critical (choked) flow; discharge coefficient 0.846.
- Orifice bore 11.85 mm (β 0.152).
- Downstream pipe velocity 56.5 m/s, Mach 0.09.
- The bore is below the 12.5 mm limit of ISO 5167-2, and the tool says so: usual for restriction orifices, so treat the result as an estimate.
- A control valve for the same duty would need Cv 4.9.

### Common questions
#### What pressure drop do I enter for a restriction orifice?

The permanent loss, from the upstream pressure to the pressure recovered 4 to 8 pipe diameters after the plate. A flow meter reads the larger differential at the taps; the tool shows both.

#### When is flow through an orifice choked?

For gas, when the ratio P<sub>2</sub>/P<sub>1</sub> falls to the critical pressure ratio, which the tool calculates. A thin sharp-edged plate is never fully choked: the discharge coefficient keeps rising, from about 0.75 at the critical ratio to 0.84 as the ratio approaches zero (Perry). For liquid, flow is limited when the pressure at the vena contracta falls below the vapour pressure.

#### What are the ISO 5167 limits for an orifice plate?

0.10 ≤ β ≤ 0.75, d ≥ 12.5 mm, 50 to 1000 mm pipe and a minimum Reynolds number. Restriction orifices often fall outside them. The tool then warns and the result is a good estimate rather than a measurement-grade value.

#### Can I use one orifice for a large pressure drop?

The tool warns when the flow is critical, since noise and vibration are likely, and suggests a multi-stage orifice to spread the drop. It also warns when the bore is under 3 mm, as small holes block easily, and suggests several orifices in series.

#### Does plate thickness matter?

The coefficients hold for thin, sharp, square-edged plates. The side notes estimate how a thick plate or a rounded entry changes C<sub>d</sub>, for information only; they are not applied.

### Typical mistakes
- Entering the tap differential instead of the permanent loss.
- Using it for a two-phase inlet: it is for single-phase vapour or liquid only.
- Ignoring a downstream Mach number near 1, where the downstream pipe may limit the flow.
