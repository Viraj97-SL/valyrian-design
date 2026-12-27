/**
 * What the hero pieces share: adopt markup that is already on the page (so the first paint needs no
 * script) or write it, keep the art geometry right in any box, and clean up after itself.
 * The same file is copied into every hero folder.
 */
export const TALL = '(max-aspect-ratio: 4/5)';
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const style = (vars) => Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';');

/** The picture behind a hero: a wide and a tall render of the same scene. */
export const picture = (base, wide, tall, alt, extra = '') =>
  `<picture><source media="${TALL}" srcset="${esc(base + tall)}"><img ${extra} src="${esc(base + wide)}" data-wide="${esc(base + wide)}" data-tall="${esc(base + tall)}" alt="${esc(alt)}"></picture>`;

export function adopt(element, name, markup, moduleUrl) {
  const listeners = [], cleanups = [];
  for (const file of ['hero-kit.css', `${name}.css`]) {
    const href = new URL(`./${file}`, moduleUrl).href;
    if (![...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) {
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
    }
  }
  const written = !element.querySelector(`.${name}`);
  if (written) element.innerHTML = markup;
  const root = element.querySelector(`.${name}`);
  root.dataset.live = '';

  const on = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler, options));
  };

  // A tall box inside a wide window (or the other way round) needs the other render: the <source>
  // only knows about the window, so choose by the box instead.
  const tall = matchMedia(TALL);
  const choose = () => {
    const isTall = root.clientWidth / Math.max(1, root.clientHeight) <= 0.8;
    if (isTall === tall.matches) return;
    root.querySelectorAll('picture').forEach((p) => {
      p.querySelector('source')?.remove();
      const img = p.querySelector('img');
      img.src = img.dataset[isTall ? 'tall' : 'wide'];
    });
  };
  const resize = new ResizeObserver(choose);
  resize.observe(root);
  cleanups.push(() => resize.disconnect());

  return {
    root, on,
    add: (fn) => cleanups.push(fn),
    emit: (type, detail) => element.dispatchEvent(new CustomEvent(`${name}:${type}`, { detail, bubbles: true })),
    destroy() {
      listeners.splice(0).forEach((off) => off());
      cleanups.splice(0).forEach((fn) => fn());
      delete root.dataset.live;
      if (written) element.innerHTML = '';
    },
  };
}
