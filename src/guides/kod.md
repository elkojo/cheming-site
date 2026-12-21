---
updated: '2026-12-21'
---
<!-- Guide for /kod/ (owner-approved 2026-12-16, from Cheming/SEO-tool-guides_R00.md). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It sizes a horizontal flare knock-out drum by the method of API RP 521: the dropout velocity of the design droplet, the vapour space and the length needed for the droplet to settle, the liquid holdup, nozzle velocity and Mach number, and an optional mist eliminator. It also finds the smallest drum that meets the same limits, and draws the drum to scale with the droplet path.

### How to size a knock-out drum with this tool
1. Enter the operating pressure and temperature, and the vapour molar mass, compressibility and viscosity.
2. Enter the liquid density and the design droplet diameter. API RP 521 removes droplets of 300 to 600 µm in the drum and leaves smaller ones to the flare.
3. Choose one or two vapour passes and the head type.
4. Enter a trial inside diameter, length and liquid levels (LLL, NLL, HLL).
5. Enter the vapour flow, the liquid arriving with the release and the pump-out rate.
6. Check the result: utilization of at least 100 % means the droplet reaches the liquid before the outlet. Then check the holdup, the nozzles and, if fitted, the mist eliminator. Section 6, "Smallest drum", searches for the minimum diameter with the same level fractions and limits.

### Worked example
The calculator opens with these values, so you can follow along:

The original sheet's case: 136 078 kg/h (300 000 lb/h) of vapour, M 122.24, at 6.89 bar a and 43.3 °C; 500 µm droplets of liquid at 801 kg/m³; one pass through a drum of 1981 mm inside diameter and 3048 mm tangent to tangent with 2:1 heads, high liquid level 1270 mm.
- Vapour density 32.0 kg/m³; dropout velocity 0.572 m/s (Re 917, C 0.479).
- Vapour space 711 mm; horizontal velocity 1.19 m/s; residence time 2.57 s against a dropout time of 1.24 s: utilization 207 %. API required length 1474 mm.
- Holding time at the pump-out 22.6 min; surge time for the arriving liquid 134 min.
- Inlet nozzle 18 in: 7.7 m/s, Mach 0.046.
- Smallest drum with the same level fractions at L/D 3: 1000 mm × 3000 mm.

### Common questions
#### How does the drum separate the liquid?

The vapour moves along the drum above the high liquid level while the droplet falls at its dropout velocity. If the vapour residence time is at least the dropout time, the droplet reaches the liquid before the outlet. The sketch shows the path: blue when it lands in time, red when it does not.

#### How is the dropout velocity calculated?

From a force balance on the droplet, with the drag coefficient taken from the standard drag curve for rigid spheres (Clift, Grace and Weber). The tool solves for it without iterating on velocity.

#### How much liquid must the drum hold?

API RP 521 asks for the liquid from a release lasting 20 to 30 minutes, plus the slop and drain volume, while still leaving the vapour space. The tool includes the volume of the heads.

#### One or two vapour passes?

With two passes (a centre inlet with an outlet at each end, or the reverse), each pass carries half the vapour over about half the length. A large flow can then fit in a shorter drum.

#### Does a flare knock-out drum need a mist eliminator?

The tool treats it as optional. When fitted, it is sized with GPSA K factors derated for pressure.

#### Can I size a vertical knock-out drum here?

No, this tool is for horizontal drums.

### Typical mistakes
- Using the operating liquid density for the droplet when the released liquid is different.
- Forgetting liquid already in the drum from earlier releases, which adds to the holdup.
- Accepting the default Mach and vapour-space limits without checking them against your project basis.
