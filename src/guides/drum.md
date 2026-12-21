---
updated: '2026-12-21'
---
<!-- Guide for /drum/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It calculates the total volume of a horizontal or vertical drum (vessel) and the partial liquid volume at each level, with exact geometry for 2:1 semi-ellipsoidal, torispherical (10 % Klöpper, ASME F&D, Korbbogen), hemispherical and flat heads. From the volumes between the liquid levels and the flow rate it gives the hold-up time and the surge time, and it draws the drum to scale with the levels marked.

### How to calculate drum hold-up and surge time with this tool
1. In "Drum", choose the orientation (horizontal or vertical) and whether the levels are measured from the bottom tangent line or from the bottom of the head.
2. Choose the head type (both ends alike), then enter the inside diameter D and the tangent-to-tangent length L. The tool shows the head depth, the volume of one head, the shell volume and the total volume.
3. In "Liquid levels", enter the heights of HLL, NLL and LLL, and optionally HHLL and LLLL (the trip levels). Each level gets its volume, cross section and liquid surface.
4. In "Hold-up and surge", choose "One rate (in = out)" or "Inflow and outflow", and enter the flow.
5. Read the volume and time between each pair of levels: alarm to trip (rising and falling), surge from NLL to HLL, hold-up from LLL to NLL, and the working volume from LLL to HLL.

### Worked example
The calculator opens with these values, so you can follow along:

A horizontal drum, 3.0 m inside diameter and 12.0 m tangent to tangent with 2:1 semi-ellipsoidal heads: total volume 91.9 m³. Levels LLL 0.5 m, NLL 1.0 m, HLL 1.5 m; 200 m³/h in and out.
- Surge, NLL to HLL: 19.4 m³, 5.8 min.
- Hold-up, LLL to NLL: 16.8 m³, 5.0 min.
- Working volume, LLL to HLL: 36.1 m³, 10.8 min.

### Common questions
#### How do I calculate the volume of a partially filled horizontal tank?

Choose "Horizontal" and type the liquid height. The tool adds the liquid in the shell to the liquid in both heads. Ellipsoidal and hemispherical heads have a closed formula; torispherical heads are integrated numerically.

#### What is the difference between hold-up time and surge time?

Hold-up is the liquid between LLL and NLL: how long the outflow can continue after the inflow is lost. Surge is the volume between NLL and HLL: how long the drum can take the inflow with the outlet blocked.

#### What is the volume of a 2:1 elliptical head?

π·D<sup>3</sup>/24 on the inside diameter, with a head depth of D/4. A hemispherical head holds π·D<sup>3</sup>/12. Perry's handbook gives 0.0809·D<sup>3</sup> for the ASME torispherical head.

#### Are levels in a vertical drum measured from the tangent line?

They usually are, and this is the default. Levels below the bottom tangent line are then negative. Switch to "Bottom of head" if your levels start at the lowest point of the vessel.

#### Is the wall thickness or the drum internals included?

No. All dimensions are inside dimensions, and demisters, baffles, boots and nozzles are not deducted. The DIN head profiles are defined on the outside diameter, and applying them to the inside diameter makes the head volume about 0.2 to 1 % low (see Notes).

### Typical mistakes
- Typing the outside diameter instead of the inside diameter.
- Measuring the levels of a horizontal drum from the bottom of a boot or a nozzle rather than the bottom of the shell.
- Counting the overall length (with the heads) as the tangent-to-tangent length L.
