<!-- Guide for /pump/ (owner-approved 2026-12-16, from Cheming/SEO-tool-guides_R00.md). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It works out a centrifugal pump circuit for three flow cases: suction and discharge pressure, differential head, the control valve pressure drop on the pump curve, NPSH available against an NPSH required estimate, specific speed, the maximum discharge pressure for piping design, and shaft power with motor rating per API 610.

### How to use it
1. Enter the normal flow (mass or volume), the liquid density and the vapour pressure at operating temperature.
2. Set the three cases as a percentage of the normal flow. The first case is the rated (sizing) case.
3. Suction side: source pressure, elevations of the suction vessel, low liquid level and pump centreline, and the friction and equipment losses at rated flow.
4. Discharge side: terminal pressure at the delivery point, its elevation, the losses, and the control valve pressure drop at rated flow.
5. Choose the speed, the number of impeller eyes, the shut-off head rise and the driver.
6. Read the head, NPSH margin, minimum suction vessel elevation, maximum discharge pressure, power and motor rating.

### Common questions
#### NPSH available vs NPSH required: what is the difference?

NPSH available is what your system gives the pump: suction pressure plus static head, minus losses and vapour pressure, at the pump centreline. NPSH required is what the pump needs to avoid cavitation, and it comes from the vendor. Before a vendor curve exists, the tool estimates NPSH required from a typical suction specific speed (9 000 in US units, after Evans). The vendor's figure always governs.

#### How high must the suction vessel be?

The tool gives the minimum suction vessel elevation that just provides the NPSH required, so you can set the layout early.

#### How does the control valve pressure drop change with flow?

It is fixed at rated flow, and that sizes the pump. At other flows the pump curve gives the discharge pressure and the control valve takes up the difference. The chart shows this as the gap between the pump curve and the system curve.

#### What is the maximum discharge pressure for?

Design pressure of the discharge piping. Per API 610 it is the maximum suction pressure plus the most head the pump can develop, which is the shut-off head (raised for turbine overspeed to trip).

#### How big should the motor be?

API 610 rates motors at no less than 125 % of the rated shaft power below 22 kW, 115 % from 22 to 55 kW and 110 % above 55 kW.

#### Where does the efficiency come from?

Type the vendor's value, or switch "Rated efficiency" to Estimate for a correlation of the GPSA curves (Branan). It is valid for 50 to 300 ft of head and 100 to 1 000 US gpm, and is accurate to about 7 %.

### Typical mistakes
- Taking the vapour pressure at the wrong temperature (it must be at the pumping temperature).
- Measuring static head from the normal liquid level instead of the low liquid level.
- Treating the generic parabolic pump curve as the real one after the vendor curve is known.
