// Page side of the API 526 valve choice: list of the bodies and of the orifice letters, chosen one marked.
import { API526, IN2 } from '../calc/psvl';
import type { Mat526 } from '../calc/psvl-api526';
import { fromSI, type Unit } from '../calc/units';
import { fmt } from '../run/types';
import { gauge, type Body526 } from '../run/valve526';

export function showBodies(root: ParentNode, v: Body526 | undefined, mat: Mat526, orifice: number | undefined, p: Unit, area: Unit): void {
  const pu = (psig: number | null) => (psig === null ? '–' : fmt(fromSI(p, gauge(psig)))), bp = v?.bp;
  root.querySelector('[data-b526]')!.innerHTML = bp ? bp.rows.map((x) => `<tr${x === bp.chosen ? ' class="sel"' : ''}><th scope="row">${x.r.b}</th><td>${x.r.ci} × ${x.r.co}</td><td class="num">${pu(x.limit)}</td><td class="num">${pu(x.out)}</td><td>${x.fits ? '✓' : ''}</td></tr>`).join('') : '';
  if (v) root.querySelector('[data-b526cap]')!.textContent = v.letter ? `API 526 bodies: ${v.letter} orifice, ${({ cs: 'carbon steel', crmo: 'chrome-molybdenum steel', ss: 'austenitic stainless steel' })[mat]}, ${v.kind === 's' ? 'spring-loaded' : 'pilot-operated'}` : 'API 526 bodies for this orifice and material';
  for (const tr of root.querySelectorAll<HTMLElement>('[data-o526]')) tr.classList.toggle('sel', tr.dataset.o526 === String(orifice));
  for (const td of root.querySelectorAll<HTMLElement>('[data-o526a]')) td.textContent = fmt(fromSI(area, API526[+td.dataset.o526a!].a * IN2));
}
