// The explorer's behaviour. build-studio.mjs inlines this after the colour, export and demo page scripts, with DATA.
const $ = (id) => document.getElementById(id);
const { directions, palettes, pairings } = DATA;
const byId = (list, id) => list.find((x) => x.id === id);
const state = { theme: 'kiln-room', palette: '', type: '', scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', width: 'full', format: 'css' };

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (byId(directions, q.get('theme'))) state.theme = q.get('theme');
  state.palette = byId(palettes, q.get('palette')) ? q.get('palette') : '';
  state.type = byId(pairings, q.get('type')) ? q.get('type') : '';
  if (['light', 'dark'].includes(q.get('scheme'))) state.scheme = q.get('scheme');
}
const writeHash = () => history.replaceState(null, '', `#theme=${state.theme}${state.palette && `&palette=${state.palette}`}${state.type && `&type=${state.type}`}&scheme=${state.scheme}`);

/** The theme as it stands: the direction's structure, with any other palette or pairing laid over it. */
function spec() {
  const d = byId(directions, state.theme);
  const base = directionSpec(d);
  const p = state.palette && state.palette !== d.palette ? byId(palettes, state.palette) : null;
  const t = state.type && byId(pairings, state.type);
  return { ...base, ...(p ? schemes(p) : {}), ...(t ? { display: t.display, text: t.text } : {}), title: [base.title, p && `in ${p.name}`, t && `set as ${t.title}`].filter(Boolean).join(' ') };
}

function fitHeadline() {
  const h = $('frame').querySelector('h1');
  h.style.fontSize = '';
  let size = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth + 1 && size > 24) h.style.fontSize = `${(size *= 0.94)}px`;
}

function render() {
  const d = byId(directions, state.theme);
  const p = byId(palettes, state.palette || d.palette);
  const s = spec();
  const colours = s[state.scheme];
  // The caption follows the picture: a borrowed material is named for what it is.
  const owner = directions.find((x) => x.palette === p.id);
  const [caption, price] = owner ? VD_CARDS[owner.id] : [p.name, '£24'];
  $('frame').innerHTML = vdPage(d.id, { scheme: state.scheme, image: `../assets/materials/${p.id}.webp`, caption, price });
  $('frame').classList.toggle('phone', state.width === 'phone');
  const page = $('frame').firstElementChild;
  const style = { ...Object.fromEntries(Object.entries(colours).map(([k, v]) => [`--${k}`, v])), '--font-display': `"${s.display.family}"`, '--display-weight': s.display.weight, '--display-stretch': `${s.display.stretch ?? 100}%`, '--font-text': `"${s.text.family}", system-ui`, '--text-weight': s.text.weight, colorScheme: state.scheme };
  for (const [k, v] of Object.entries(style)) k.startsWith('--') ? page.style.setProperty(k, v) : (page.style[k] = v);
  $('photo').src = `../assets/materials/${p.id}.webp`;
  $('photo').alt = `${p.name}: the object this palette is taken from`;
  $('mname').textContent = p.name;
  $('mtrade').textContent = `For: ${p.trade}. Type: ${s.display.family} with ${s.text.family}.`;
  $('swatches').innerHTML = ['ground', 'surface', 'text', 'muted', 'accent', 'quiet'].map((r) => `<button type="button" data-hex="${colours[r]}" style="background:${colours[r]};color:${labelOn(colours[r])}">${r}<br>${colours[r]}</button>`).join('');
  $('character').textContent = `${d.title}. ${d.character}`;
  $('theme').value = state.theme; $('palette').value = state.palette; $('type').value = state.type;
  for (const b of document.querySelectorAll('[data-scheme]:not(.vd-page)')) b.setAttribute('aria-pressed', b.dataset.scheme === state.scheme);
  for (const b of document.querySelectorAll('[data-width]')) b.setAttribute('aria-pressed', b.dataset.width === state.width);
  for (const b of $('wall').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === p.id);
  for (const b of $('pairs').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === state.type);
  for (const b of $('formats').children) b.setAttribute('aria-pressed', b.dataset.format === state.format);
  $('code').textContent = FORMATS[state.format][2](s);
  document.fonts.ready.then(fitHeadline);
  writeHash();
}

async function copy(text, say) {
  try { await navigator.clipboard.writeText(text); say.textContent = 'Copied.'; } catch { say.textContent = 'The browser blocked the clipboard. Select the text and copy it.'; }
}

const change = (patch) => { Object.assign(state, patch); render(); };
const toStudio = () => { $('studio').scrollIntoView(); $('studio').focus({ preventScroll: true }); };

$('wall').innerHTML = palettes.map((p) => `<li><button type="button" data-id="${p.id}" style="background:${p.ground};color:${p.text}"><img src="../assets/materials/${p.id}.webp" alt="" loading="lazy" width="800" height="600"><span>${p.name}<i>${[p.surface, p.accent, p.accent2].map((c) => `<b style="background:${c}"></b>`).join('')}</i></span></button></li>`).join('');
$('wall').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  // A material that a theme was built around brings that theme with it.
  const own = directions.find((d) => d.palette === b.dataset.id);
  const apply = () => { change({ palette: b.dataset.id, ...(own && { theme: own.id, type: '' }) }); document.documentElement.style.scrollBehavior = 'auto'; toStudio(); document.documentElement.style.scrollBehavior = ''; };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
  const img = b.querySelector('img');
  img.style.viewTransitionName = 'material'; $('photo').style.viewTransitionName = 'none';
  document.startViewTransition(() => { img.style.viewTransitionName = ''; $('photo').style.viewTransitionName = 'material'; apply(); });
});

$('theme').innerHTML = directions.map((d) => `<option value="${d.id}">${d.title}</option>`).join('');
$('palette').innerHTML = `<option value="">The theme’s own</option>${palettes.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}`;
$('type').innerHTML = `<option value="">The theme’s own</option>${pairings.map((t) => `<option value="${t.id}">${t.display.family} with ${t.text.family}</option>`).join('')}`;
$('theme').addEventListener('change', (e) => change({ theme: e.target.value, palette: '', type: '' }));
$('palette').addEventListener('change', (e) => change({ palette: e.target.value }));
$('type').addEventListener('change', (e) => change({ type: e.target.value }));
for (const b of document.querySelectorAll('button[data-scheme]')) b.addEventListener('click', () => change({ scheme: b.dataset.scheme }));
for (const b of document.querySelectorAll('button[data-width]')) b.addEventListener('click', () => change({ width: b.dataset.width }));
$('swatches').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) copy(b.dataset.hex, $('said')); });
$('formats').innerHTML = Object.entries(FORMATS).map(([k, [label]]) => `<button type="button" data-format="${k}">${label}</button>`).join('');
$('formats').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) change({ format: b.dataset.format }); });
$('copy').addEventListener('click', () => { copy($('code').textContent, $('copied')); $('export').scrollIntoView(); });
$('copycode').addEventListener('click', () => copy($('code').textContent, $('copied')));
$('save').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([$('code').textContent], { type: 'text/plain' }));
  a.download = `${state.theme}.${FORMATS[state.format][1]}`;
  a.click();
  URL.revokeObjectURL(a.href);
});
$('pairs').innerHTML = pairings.map((t) => `<li><button type="button" data-id="${t.id}"><img src="../assets/pairings/${t.id}.webp" alt="${t.title}, set in ${t.display.family} and ${t.text.family}" loading="lazy" width="${t.kind === 'object' ? 960 : 760}" height="${t.kind === 'object' ? 720 : 1000}"><strong>${t.display.family} with ${t.text.family}</strong><em>${t.title}. ${t.why}</em></button></li>`).join('');
$('pairs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { change({ type: b.dataset.id }); toStudio(); } });
addEventListener('resize', fitHeadline);
addEventListener('hashchange', () => { readHash(); render(); });
readHash();
render();
