// Keyboard, touch, fitting, presenter view and a reading view for phones.
// The address keeps the slide number. ?ratio=4:3 forces the shape. ?audience is the second screen.
(() => {
  const root = document.documentElement;
  const stage = document.querySelector('body>.stage');
  const slides = [...stage.querySelectorAll(':scope>.slide')];
  const query = new URLSearchParams(location.search);
  const audience = query.has('audience');
  const upright = matchMedia('screen and (max-aspect-ratio:4/5)');
  let now = 0;
  let other = null; // the second window, or the window that opened this one
  let started = null;
  let narrow = false;

  const make = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };
  const button = (label, press) => make('button', { type: 'button', textContent: label, onclick: press });

  const clock = make('output');
  const elapsed = make('output');
  const count = make('output');
  const current = make('div', { className: 'view' });
  const next = make('div', { className: 'view' });
  const say = make('div', { className: 'say', tabIndex: 0 });
  const presenter = make('div', { className: 'presenter' },
    make('header', {}, make('span', {}, 'Slide ', count), make('span', {}, 'Time ', clock), make('span', {}, 'Talking for ', elapsed)),
    make('section', {}, current),
    make('section', { className: 'side' }, make('span', { textContent: 'Next' }), next, make('span', { textContent: 'Notes' }), say),
    make('footer', {},
      button('Back', () => show(now - 1)), button('Next slide', () => show(now + 1)),
      button('Restart timer', () => { started = Date.now(); tick(); }),
      button('Second screen', openAudience), button('Close', () => present(false)),
      make('span', { className: 'help', textContent: 'P closes this view. With two screens, open the second one and drag it across.' })));
  const words = make('div');
  const where = make('span');
  const reader = make('div', { className: 'reader' },
    make('nav', {}, button('Back', () => show(now - 1)), button('Next', () => show(now + 1)), where), words);
  document.body.append(presenter, reader);

  function fit() {
    const ratio = query.get('ratio') ?? (!upright.matches && innerWidth / innerHeight < 1.55 ? '4:3' : '16:9');
    narrow = ratio === '4:3';
    const w = narrow ? 1200 : 1600;
    root.dataset.ratio = narrow ? '4:3' : '16:9';
    root.style.setProperty('--w', `${w}px`);
    root.style.setProperty('--ar', `${w}/900`);
    page.textContent = `@media print{@page{size:${w}px 900px;margin:0}}`;
    stage.style.setProperty('--fit', upright.matches ? root.clientWidth / w : Math.min(innerWidth / w, innerHeight / 900));
    if (root.classList.contains('presenting')) previews();
  }
  const page = document.head.appendChild(document.createElement('style'));

  function preview(box, slide) {
    box.replaceChildren();
    if (!slide) return box.append(make('p', { textContent: 'End of the deck.', style: 'padding:16px' }));
    const copy = slide.cloneNode(true);
    copy.classList.add('on');
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    const holder = make('div', { className: 'stage' }, copy);
    holder.style.setProperty('--k', box.clientWidth / (narrow ? 1200 : 1600));
    box.append(holder);
  }
  function previews() {
    preview(current, slides[now]);
    preview(next, slides[now + 1]);
    say.textContent = slides[now].querySelector('.notes')?.textContent ?? '';
  }
  function tick() {
    const d = new Date();
    clock.textContent = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const s = Math.floor((Date.now() - (started ?? Date.now())) / 1000);
    elapsed.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  let timer = 0;
  function present(on) {
    root.classList.toggle('presenting', on);
    clearInterval(timer);
    if (!on) return stage.focus();
    started ??= Date.now();
    timer = setInterval(tick, 500);
    tick();
    previews();
    presenter.querySelector('footer button:nth-child(2)').focus();
  }
  function openAudience() {
    const url = new URL(location.href);
    url.searchParams.set('audience', '');
    url.hash = String(now + 1);
    other = window.open(url.href, 'audience', 'width=1200,height=700');
    if (!other) say.textContent = 'The browser blocked the second window. Allow pop-ups for this file, or show this window as it is.';
  }

  function show(n, told = false) {
    now = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, i) => { s.classList.toggle('on', i === now); s.setAttribute('aria-hidden', String(i !== now)); s.inert = i !== now; });
    stage.setAttribute('aria-label', `Slide ${now + 1} of ${slides.length}`);
    count.textContent = where.textContent = `${now + 1} of ${slides.length}`;
    const said = (e) => {
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const parts = [];
      while (walk.nextNode()) if (walk.currentNode.textContent.trim()) parts.push(walk.currentNode.textContent.trim());
      return parts.join(' ');
    };
    const text = [...slides[now].querySelectorAll('h1,h2,h3,p,li,blockquote,cite,tr,[role="img"]')]
      .filter((e) => !e.closest('.notes,.foot') && !e.parentElement.closest('li,blockquote,tr'));
    words.replaceChildren(...text.map((e) => make(/^H/.test(e.tagName) ? 'h2' : 'p', { textContent: e.getAttribute('aria-label') ?? said(e) })));
    history.replaceState(null, '', `#${now + 1}`);
    if (root.classList.contains('presenting')) previews();
    if (!told) other?.postMessage({ slide: now }, '*');
  }

  addEventListener('message', (e) => {
    if (!Number.isInteger(e.data?.slide) || (e.source !== other && e.source !== window.opener)) return;
    other = e.source;
    show(e.data.slide, true);
  });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'p' || e.key === 'P') { if (!audience) present(!root.classList.contains('presenting')); return; }
    if (e.key === 'Escape') { present(false); return; }
    if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('a,button')) return;
    const to = { ArrowRight: now + 1, ArrowDown: now + 1, PageDown: now + 1, ' ': now + (e.shiftKey ? -1 : 1), ArrowLeft: now - 1, ArrowUp: now - 1, PageUp: now - 1, Home: 0, End: slides.length - 1 }[e.key];
    if (to === undefined || (upright.matches && /Arrow(Up|Down)| /.test(e.key))) return;
    if (e.target === say && /Up|Down/.test(e.key)) return;
    e.preventDefault();
    show(to);
  });
  let from = null;
  stage.addEventListener('pointerdown', (e) => { from = e.target.closest('a') ? null : [e.clientX, e.clientY]; });
  stage.addEventListener('pointercancel', () => { from = null; });
  stage.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
    from = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(now + (dx < 0 ? 1 : -1));
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) show(now + (e.clientX < innerWidth / 3 ? -1 : 1));
  });
  addEventListener('resize', fit);
  addEventListener('hashchange', () => show(Number(location.hash.slice(1)) - 1 || 0));
  if (audience) other = window.opener;
  fit();
  show(Number(location.hash.slice(1)) - 1 || 0, true);
})();
