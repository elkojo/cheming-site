// Page side of the pipe selection: the schedules that exist for a size, and the roughness of the material list.
import { schedulesFor, type Schedule } from '../calc/pipes';

/** Fills the schedule list for the size; keeps the schedule (or `want`) when it exists. */
export function fillSchedules(nps: HTMLSelectElement, sched: HTMLSelectElement, want = sched.value): void {
  const list = schedulesFor(nps.value);
  sched.replaceChildren(...list.map((s) => new Option(s, s)), new Option('own ID', 'own'));
  sched.value = want === 'own' ? 'own' : list.includes(want as Schedule) ? want : list.includes('40') ? '40' : list.includes('STD') ? 'STD' : list[0];
}
/** The material list follows a typed roughness (m). */
export function showMaterial(mat: HTMLSelectElement, eps: number): void {
  mat.value = [...mat.options].find((o) => o.value && Math.abs(Number(o.value) - eps) <= 1e-9 + 1e-3 * eps)?.value ?? '';
}
