// Opens a calculator from a filled-in link: reads the part after "#", hands it to the page, shows what was not used.
import { parseLink, type LinkInputs } from '../run/link';
import type { SpecSlug } from '../run/specs';

export function linkInit(root: HTMLElement, slug: SpecSlug, apply: (link: LinkInputs) => void): void {
  const note = root.querySelector<HTMLElement>('[data-linknote]')!;
  const list = (name: string, items: string[]) => {
    const box = note.querySelector<HTMLElement>(`[data-ln-${name}]`)!;
    box.hidden = !items.length;
    box.querySelector('ul')!.replaceChildren(...items.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  };
  const open = () => {
    const link = parseLink(slug, location.hash);
    if (!link) return;
    apply(link);
    list('problems', link.problems); list('defaults', link.defaults);
    note.hidden = false;
  };
  // "Clear all inputs" also drops the link, so a reload does not bring it back
  root.querySelector('[data-reset]')!.addEventListener('click', () => {
    if (note.hidden) return;
    note.hidden = true;
    history.replaceState(null, '', location.pathname + location.search);
  });
  window.addEventListener('hashchange', open);
  open();
}
