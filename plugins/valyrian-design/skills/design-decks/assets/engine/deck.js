// Keyboard, touch and fitting. The address keeps the slide number. ?ratio=4:3 forces the shape.
const stage = document.querySelector('.stage');
const slides = [...stage.querySelectorAll('.slide')];
const asked = new URLSearchParams(location.search).get('ratio');
let now = 0;

function fit() {
  const narrow = asked ? asked === '4:3' : innerWidth / innerHeight < 1.55;
  const w = narrow ? 1200 : 1600;
  document.documentElement.dataset.ratio = narrow ? '4:3' : '16:9';
  stage.style.setProperty('--w', `${w}px`);
  stage.style.setProperty('--fit', Math.min(innerWidth / w, innerHeight / 900));
}

function show(n) {
  now = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((s, i) => { s.classList.toggle('on', i === now); s.setAttribute('aria-hidden', String(i !== now)); });
  stage.setAttribute('aria-label', `Slide ${now + 1} of ${slides.length}`);
  history.replaceState(null, '', `#${now + 1}`);
}

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const to = { ArrowRight: now + 1, ArrowDown: now + 1, PageDown: now + 1, ' ': now + (e.shiftKey ? -1 : 1), ArrowLeft: now - 1, ArrowUp: now - 1, PageUp: now - 1, Home: 0, End: slides.length - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  show(to);
});
let from = null;
stage.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
stage.addEventListener('pointerup', (e) => {
  if (!from) return;
  const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
  from = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(now + (dx < 0 ? 1 : -1));
  else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) show(now + (e.clientX < innerWidth / 3 ? -1 : 1));
});
addEventListener('resize', fit);
addEventListener('hashchange', () => show(Number(location.hash.slice(1)) - 1 || 0));
fit();
show(Number(location.hash.slice(1)) - 1 || 0);
