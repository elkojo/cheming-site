---
updated: '2026-12-21'
---
<!-- Guide for /pressure-loss-non-circular-piping/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator; not printed. -->

### What this calculator does
It calculates the frictional pressure drop of a liquid or a gas in a duct or channel that is not a round pipe: a rectangular duct, a concentric annulus, an equilateral triangle, an ellipse, or any other shape described by its flow area and wetted perimeter. In turbulent flow it uses the hydraulic diameter D<sub>h</sub> = 4·A/P in the Darcy–Weisbach equation with the Colebrook–White friction factor. In laminar flow it uses the shape's own friction constant f·Re after Shah and London. Fittings are added by equivalent length.

### How to calculate pressure drop in a non-circular duct
1. Channel: choose the cross-section and enter its inside dimensions: width and height for a rectangle, outer and inner diameter for an annulus, the side for a triangle, the major and minor axes for an ellipse.
2. For "Any shape", enter the flow area, the wetted perimeter and, if you know it, the laminar friction constant f·Re.
3. Check the calculated flow area, wetted perimeter, hydraulic diameter and laminar friction constant, then pick a wall material or type the roughness ε.
4. Fluid: choose Liquid or Gas or vapour and enter the flow and fluid properties.
5. Length: enter the straight length and the fittings.
6. Pressure drop: read the velocity, Reynolds number (based on D<sub>h</sub>), friction factor and pressure drop, and any warnings.

### Worked example
The calculator opens with these values, so you can follow along:

The defaults describe a channel with the flow area of an 8 in Schedule 40 pipe (32 275 mm²) and a wetted perimeter of 638 mm, so the hydraulic diameter is 202.4 mm. With the same liquid as the Pressure Loss tool (36.5 kg/s, 862.68 kg/m³, 0.6503 cP) over 100 m:
- Velocity 1.31 m/s; Reynolds number 351 900, turbulent.
- Darcy friction factor 0.0162; pressure drop 0.0593 bar.
- The result is within 0.3 % of the round pipe, a quick check of the method. Choose a rectangle, annulus, triangle or ellipse for other shapes.

### Common questions
#### What is the hydraulic diameter?

Four times the flow area divided by the wetted perimeter. For a full circular pipe it equals the inside diameter, so a round-pipe friction factor can be applied to other shapes. Perry's Handbook calls it a good approximation for turbulent flow, less so for very narrow or sharp-cornered shapes.

#### Why does laminar flow need a different method?

In laminar flow the friction depends on the shape itself, and the hydraulic diameter alone does not capture it. The tool uses f = (f·Re)/Re with the shape's constant: 64 for a circle, 56.9 for a square and 96 for a wide slot. For the rectangle, annulus, triangle and ellipse it calculates the constant from the dimensions (Shah and London).

#### What f·Re should I type for "Any shape"?

The constant for your shape, if you know it. If not, 64 is a first estimate. It only affects laminar flow.

#### How do I enter an annulus, for example in a double-pipe heat exchanger?

Choose "Concentric annulus". The outer diameter is the inside diameter of the outer pipe, and the inner diameter is the outside diameter of the inner pipe. The tool covers only concentric annuli.

#### Are the fitting Le/D values valid for ducts?

They were measured on round pipe. Applied with the hydraulic diameter they are only an estimate.

### Typical mistakes
- Counting only the outer wall of an annulus in the wetted perimeter. Both walls are wetted; the "Concentric annulus" option counts them for you.
- Leaving f·Re at 64 for "Any shape" in laminar flow when the shape is far from round, such as a narrow slot.
- Entering outside duct dimensions instead of the inside (flow) dimensions.
