---
updated: '2026-12-21'
---
<!-- Guide for /humidity/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It converts between relative humidity, dew and frost point, wet-bulb temperature, mixing ratio, absolute humidity, ppm water content and enthalpy. Type any one value and all the others follow. It works for air at 1 atm or, in Advanced mode, for air and other gases at any pressure. It also gives ± uncertainties, the pressure dew point and a psychrometric chart.

### How to convert humidity with this tool
1. Choose the mode: "Air – basic" (air at 1013.25 hPa) or "Advanced" (other pressures, other gases, more quantities). Pick Metric or Non-metric units.
2. Section 1, Conditions: enter the temperature (dry bulb). In Advanced mode, give either the total pressure or the elevation, and choose the gas (air, CH₄, CO₂, SF₆, Ar, O₂, N₂, H₂ or a compound from the Properties list).
3. Section 2: type any one humidity value. It becomes the given value (yellow) and the rest are calculated (green). Choose the wet bulb: Thermodynamic or Psychrometer (WMO).
4. To see the ± on every result, enter the uncertainty of the given value and of the temperature.
5. In Advanced mode, section 3 gives the saturation and gas properties (enhancement factor, density, specific volume) and section 4 the dew point at another pressure.
6. Check the psychrometric chart (the dot is the current state) and any warnings, for example at or above saturation.

### Worked example
The calculator opens with these values, so you can follow along:

Air at 23 °C and 1013.25 hPa with 50 % relative humidity:
- Dew point 12.03 °C; wet-bulb temperature 16.24 °C.
- Absolute humidity 10.33 g/m³; mixing ratio 8.79 g/kg dry air.
- Enthalpy 45.5 kJ/kg dry air; water vapour pressure 14.11 hPa.
- Density of the humid air 1.186 kg/m³.

### Common questions
#### What is the difference between dew point and frost point?

Both are the temperature at which the cooled gas becomes saturated: over liquid water (dew point) or over ice (frost point). The "Dew/frost point" row shows the frost point when it is below 0 °C. Advanced mode also gives the dew point over water below 0 °C, which is lower than the frost point.

#### How do I find the pressure dew point of compressed air?

Use section 4, "Dew point at another pressure". Compression keeps the composition, so the water vapour pressure scales with the total pressure. Enter the other pressure as P<sub>2</sub> and read the dew point there.

#### Thermodynamic wet bulb or psychrometer: which one should I use?

The thermodynamic wet bulb (adiabatic saturation temperature) suits evaporative coolers, cooling towers and quench calculations, for any gas. The psychrometer option evaluates a ventilated wet-bulb thermometer reading in air (WMO-No. 8). In air the two differ by about 0.1 °C. The psychrometer equation does not apply to other gases.

#### Can I calculate humidity of nitrogen, methane or CO<sub>2</sub>, or at high pressure?

Yes, in Advanced mode. The tool calculates the enhancement factor (water vapour reaches a slightly higher partial pressure in a gas than over pure water) for every gas and pressure. Above about 1 MPa (2 MPa for air) it is less certain, and the tool warns.

#### Why does the enthalpy differ from my psychrometric chart?

The zero point is dry gas at 0 °C and liquid water at 0.01 °C, as ASHRAE uses. US charts often start dry air at 0 °F: subtract 7.68 BTU/lb to compare.

### Typical mistakes
- Using "Air – basic" for a site at altitude or a process at pressure. Switch to Advanced and give the elevation or the pressure.
- Taking a dew point measured at line pressure as if it applied at atmospheric pressure, or the other way round.
- Mixing up ppm by volume and by mass, or dry and wet basis. Advanced mode lists each one separately.
