---
updated: '2026-12-21'
---
<!-- Guide for /ped/ (draft 2026-12-16, awaiting owner review). Rendered under the calculator, above Calculation basis; not printed. -->

### What this calculator does
It finds the PED category (sound engineering practice, or category I to IV) of pressure equipment under the Pressure Equipment Directive 2014/68/EU, and lists the conformity assessment modules allowed for that category. It covers vessels, piping, steam generators and pressure or safety accessories, draws the matching Annex II table and marks your design point on it. It is a quick classification aid: the manufacturer, and the notified body where one is involved, confirm the final classification.

### How to find the PED category with this tool
1. Choose the equipment: vessel, piping, steam generator or accessory (pressure accessory or safety accessory).
2. Choose the fluid state, gas or vapour or liquid, and the fluid group: Group 1 (dangerous) or Group 2 (all others). "Which fluids are Group 1?" lists the CLP hazard classes.
3. Enter the maximum allowable pressure PS as a gauge pressure.
4. Enter the volume V for a vessel or steam generator, or the nominal size DN for piping. The tool shows the product PS·V or PS·DN.
5. Answer the yes/no question if one appears for your table, for example an unstable gas or a fluid above 350 °C.
6. Read the category, the Annex II table that decides it and the modules you can choose from, and what the notified body does in each.

### Worked example
The calculator opens with these values, so you can follow along:

Piping for a Group 2 gas or vapour at PS 40 bar, DN 80 (NPS 3).
- PS·DN = 3200 bar.
- Table 7 (piping, gas, group 2) gives Category I.
- Allowed module: A, internal production control; no notified body. A module of a higher category may also be used.

### Common questions
#### How is the PED category determined?

By the fluid group, the fluid state and the type of equipment, which together select one of the nine Annex II tables. The position of PS against V (vessels) or DN (piping) in that table gives the category. A point exactly on a boundary line belongs to the lower category.

#### Is my fluid gas or liquid under PED?

The tool treats a fluid as a liquid only when its vapour pressure at the maximum allowable temperature is at most 0.5 bar above atmospheric. Otherwise choose "Gas or vapour".

#### Are water and steam Group 1 or Group 2?

Group 2, like every fluid not listed as Group 1. A fluid kept above its flash point counts as Group 1.

#### What is sound engineering practice (SEP)?

Equipment below the scope limits of the directive. It must be designed and made to the good engineering practice of a Member State and come with instructions for use, but it carries no CE marking and has no conformity assessment module. Equipment with PS at most 0.5 bar is outside the directive.

#### Which module should I choose?

Any module of the category, or one of a higher category. Category I has module A only, where the manufacturer self-certifies. Categories II to IV list several, each with a role for a notified body.

#### Can I classify an assembly with this tool?

No. Assemblies are assessed as a whole on top of their parts, and this is not covered here.

### Typical mistakes
- Entering PS as an absolute pressure. PED uses gauge pressure.
- Choosing "Liquid" for a liquefied gas or a hot liquid whose vapour pressure is above the 0.5 bar limit.
- Classifying a chamber with several fluids by the milder fluid instead of the one needing the highest category.
