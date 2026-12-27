// The wheel: flick it, drag it or press the button. It plays rendered frames of one 45 degree
// turn (the spoke pattern repeats after that) and, at speed, fades to their long exposure.
// Remove the script tag and the page is the still picture.
(() => {
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('wheel');
  const button = document.getElementById('spin');
  const ctx = canvas?.getContext('2d');
  if (!stage || !ctx) return;
  const narrow = matchMedia('(max-width: 899px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PERIOD = 45; // degrees
  // where the hub sits in each picture, as fractions of its width and height
  const HUBS = { hero: [0.686, 0.466], phone: [0.498, 0.463] };
  let meta, set, angle = 0, speed = 0, raf = 0, last = 0, held = null, visible = true;

  const image = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });
  const sets = {};
  function frames(name) {
    sets[name] ??= Promise.all([image(`img/spin/${name}-blur.webp`), ...Array.from({ length: meta[name].frames }, (_, i) => image(`img/spin/${name}-${String(i).padStart(2, '0')}.webp`))])
      .then(([blur, ...turn]) => ({ name, blur, turn }));
    return sets[name];
  }

  function draw() {
    const i = Math.round((((angle % PERIOD) + PERIOD) % PERIOD) / PERIOD * set.turn.length) % set.turn.length;
    const haze = Math.min(1, Math.max(0, (Math.abs(speed) - 90) / 260));
    ctx.globalAlpha = 1;
    ctx.drawImage(set.turn[i], 0, 0);
    if (haze) { ctx.globalAlpha = haze; ctx.drawImage(set.blur, 0, 0); }
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!held) {
      angle += speed * dt;
      speed *= Math.exp(-dt * 0.55); // bearing drag
      speed -= Math.sign(speed) * Math.min(Math.abs(speed), 5 * dt);
    }
    draw();
    if (!raf && visible && !held && Math.abs(speed) > 0.5) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && visible && set) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  async function use() {
    const name = narrow.matches ? 'phone' : 'hero';
    const loaded = await frames(name);
    if (name !== (narrow.matches ? 'phone' : 'hero')) return;
    set = loaded;
    const m = meta[name];
    canvas.width = m.cw; canvas.height = m.ch;
    Object.assign(canvas.style, { left: `${(m.x / m.w) * 100}%`, top: `${(m.y / m.h) * 100}%`, width: `${(m.cw / m.w) * 100}%`, height: `${(m.ch / m.h) * 100}%` });
    draw();
    canvas.classList.add('on');
  }

  const turnAt = (e) => {
    const box = stage.getBoundingClientRect();
    const [x, y] = HUBS[set.name];
    return (Math.atan2(e.clientY - box.top - y * box.height, e.clientX - box.left - x * box.width) * 180) / Math.PI;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!set || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    held = { at: turnAt(e), time: e.timeStamp };
    speed = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    const at = turnAt(e);
    const step = ((at - held.at + 540) % 360) - 180;
    const dt = Math.max(8, e.timeStamp - held.time) / 1000;
    angle += step;
    speed = Math.max(-900, Math.min(900, speed * 0.4 + (step / dt) * 0.6));
    held = { at, time: e.timeStamp };
    wake();
  });
  const release = (e) => {
    if (!held) return;
    if (e.type === 'pointercancel' || e.timeStamp - held.time > 120 || calm.matches) speed = 0;
    held = null;
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  button.addEventListener('click', async () => {
    await use();
    speed = calm.matches ? 14 : Math.min(900, Math.abs(speed) + 520); // slow and short if motion is unwelcome
    wake();
  });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting && !document.hidden; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; wake(); });
  narrow.addEventListener('change', () => { if (set) use(); });

  const start = async () => {
    try {
      meta = await (await fetch('img/spin/spin.json')).json();
      button.hidden = false;
      if (!navigator.connection?.saveData) await use(); // about 1 MB, after everything else
    } catch { button.hidden = true; } // opened as a file, or the frames are missing: the still stays
  };
  const later = () => (window.requestIdleCallback ?? setTimeout)(start);
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
