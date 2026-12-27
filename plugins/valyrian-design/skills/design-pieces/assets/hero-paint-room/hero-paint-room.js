/**
 * A paint shop's first screen: choose a card and the whole room repaints.
 *
 * The trick: the room is rendered twice, with a black wall and with a white one. Light adds up, so
 * black + (white - black) * paint is the room with any colour on the wall, bounce light included.
 */
import { adopt, esc, picture, reducedMotion, style } from './hero-kit.js';
import { ALBEDO, cardTint, inkFor, luminance, paintPixel, tint, toLinear } from './paint-light.js';

export { ALBEDO };

const CARDS = /*QUADS*/{"wide":[[[0.187,0.6678],[0.2415,0.6678],[0.239,0.769],[0.184,0.769]],[[0.2619,0.6678],[0.3164,0.6678],[0.3146,0.769],[0.2596,0.769]],[[0.3368,0.6678],[0.3913,0.6678],[0.3902,0.769],[0.3352,0.769]],[[0.4117,0.6678],[0.4662,0.6678],[0.4658,0.769],[0.4108,0.769]],[[0.4865,0.6678],[0.5411,0.6678],[0.5415,0.769],[0.4864,0.769]],[[0.5614,0.6678],[0.6159,0.6678],[0.6171,0.769],[0.562,0.769]]],"tall":[[[0.2713,0.6548],[0.4008,0.6548],[0.3998,0.7521],[0.2689,0.7521]],[[0.4353,0.6548],[0.5647,0.6548],[0.5654,0.7521],[0.4346,0.7521]],[[0.5992,0.6548],[0.7287,0.6548],[0.7311,0.7521],[0.6002,0.7521]],[[0.2607,0.8383],[0.3962,0.8383],[0.3962,0.9384],[0.2607,0.9384]],[[0.4322,0.8383],[0.5678,0.8383],[0.5678,0.9384],[0.4322,0.9384]],[[0.6038,0.8383],[0.7393,0.8383],[0.7393,0.9384],[0.6038,0.9384]]]}/*END*/;

export const defaults = {
  brand: 'Limewell Paint',
  nav: [{ label: 'Colours', href: '#colours' }, { label: 'How much do I need?', href: '#how-much' }, { label: 'Basket', href: '#basket' }],
  heading: 'See the colour on a whole wall.',
  body: 'Pick a card and the room repaints itself in morning light. Then try it at home with a sample pot.',
  colours: [
    { name: 'Chalk', hex: '#e9e4d8' }, { name: 'Butter', hex: '#f0d692' }, { name: 'Clay', hex: '#dba183' },
    { name: 'Sage', hex: '#a9b59a' }, { name: 'Harbour', hex: '#91adc0' }, { name: 'Fig', hex: '#865a62' },
  ],
  selected: 'Sage',
  order: { label: 'Order a {name} sample, £4', href: '#sample-{name}' },
  note: 'Sample price.',
  alt: 'A sunlit wall above an oak shelf with six paint cards and a vase of eucalyptus',
  // wide and tall: the first paint. black and white: the two renders the page mixes.
  pictures: {
    wide: 'sage.webp', tall: 'sage-t.webp',
    black: ['w0.webp', 'w0-t.webp'], white: ['w1.webp', 'w1-t.webp'],
  },
  cards: CARDS,
};

const fill = (text, name) => text.replaceAll('{name}', name);
const pct = (v) => `${+(v * 100).toFixed(2)}%`;

function placement(quad, prefix) {
  const xs = quad.map((p) => p[0]), ys = quad.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  return {
    [`${prefix}x`]: pct(x), [`${prefix}y`]: pct(y), [`${prefix}w`]: pct(w), [`${prefix}h`]: pct(h),
    [`${prefix}clip`]: `polygon(${quad.map(([a, b]) => `${pct((a - x) / w)} ${pct((b - y) / h)}`).join(',')})`,
  };
}

export function html(options = {}, base = './') {
  const o = { ...defaults, ...options };
  const colours = o.colours.slice(0, o.cards.wide.length);
  const chosen = colours.find((c) => c.name === o.selected) ?? colours[0];
  const cards = colours.map((c, i) => `
      <label class="card" style="${style({ ...placement(o.cards.wide[i], ''), ...placement(o.cards.tall[i], 't'), paint: cardTint(c.hex) })}">
        <input class="sr" type="radio" name="paint" value="${esc(c.name)}"${c === chosen ? ' checked' : ''}>
        <span class="swatch"></span><span class="tag">${esc(c.name)}</span>
      </label>`).join('');
  return `<section class="hk hero-paint-room" style="--ax:.3" aria-label="${esc(o.brand)}">
  <div class="art">${picture(base, o.pictures.wide, o.pictures.tall, o.alt, 'class="room" fetchpriority="high"')}<canvas class="paint" hidden></canvas>
    <fieldset><legend class="sr">Wall colour</legend>${cards}
    </fieldset>
  </div>
  <nav class="nav"><b>${esc(o.brand)}</b><ul>${o.nav.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></nav>
  <div class="copy">
    <h1>${esc(o.heading)}</h1>
    <p>${esc(o.body)}</p>
    <a class="cta" href="${esc(fill(o.order.href, chosen.name.toLowerCase()))}">${esc(fill(o.order.label, chosen.name))}</a>
    <p class="note">${esc(o.note)}</p>
  </div>
  <p class="sr" role="status"></p>
</section>`;
}

const load = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`Picture did not load: ${src}`));
  img.src = src;
});

/** Mixes the two renders on the graphics card; falls back to a plain loop without WebGL. */
function mixer(canvas, black, white) {
  canvas.width = black.naturalWidth;
  canvas.height = black.naturalHeight;
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const read = (img) => { ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, canvas.width, canvas.height); };
    const a = read(black), b = read(white), out = ctx.createImageData(canvas.width, canvas.height);
    return (k) => {
      const tables = k.map((v) => Uint8ClampedArray.from({ length: 65536 }, (_, i) => paintPixel((i >> 8) / 255, (i & 255) / 255, v) * 255));
      for (let i = 0; i < out.data.length; i += 4) {
        for (let c = 0; c < 3; c++) out.data[i + c] = tables[c][(a.data[i + c] << 8) | b.data[i + c]];
        out.data[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    };
  }
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0,1);}'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D a,b;uniform vec3 k;
    vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
    vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
    void main(){vec3 x=lin(texture2D(a,v).rgb),y=lin(texture2D(b,v).rgb);gl_FragColor=vec4(enc(clamp(x+(y-x)*k,0.,1.)),1);}`));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  [black, white].forEach((img, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.uniform1i(gl.getUniformLocation(program, 'ab'[unit]), unit);
  });
  const uniform = gl.getUniformLocation(program, 'k');
  return (k) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform3fv(uniform, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/** A thumbnail of the two renders, to work out how light the wall is behind the words. */
function sampler(black, white) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = Math.round((160 * black.naturalHeight) / black.naturalWidth);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const read = (img) => { ctx.drawImage(img, 0, 0, c.width, c.height); return ctx.getImageData(0, 0, c.width, c.height).data; };
  const a = read(black), b = read(white);
  /** Darkest and lightest wall (2nd and 98th percentile) inside rect, given in 0..1 of the art. */
  return (rect, k) => {
    const found = [];
    const clamp = (v, max) => Math.min(max, Math.max(0, Math.floor(v * max)));
    for (let y = clamp(rect.top, c.height - 1); y <= clamp(rect.bottom, c.height - 1); y++) {
      for (let x = clamp(rect.left, c.width - 1); x <= clamp(rect.right, c.width - 1); x++) {
        const i = (y * c.width + x) * 4;
        found.push(luminance([0, 1, 2].map((ch) => toLinear(paintPixel(a[i + ch] / 255, b[i + ch] / 255, k[ch])))));
      }
    }
    found.sort((p, q) => p - q);
    return [found[Math.floor(found.length * 0.02)], found[Math.floor(found.length * 0.98)]];
  };
}

export function mount(element, options = {}) {
  const o = { ...defaults, ...options };
  const base = options.base ?? new URL('./', import.meta.url).href;
  const kit = adopt(element, 'hero-paint-room', html(o, base), import.meta.url);
  const { root, on } = kit;
  const art = root.querySelector('.art'), canvas = root.querySelector('.paint'), cta = root.querySelector('.cta');
  const status = root.querySelector('[role="status"]');
  let chosen = o.colours.find((c) => c.name === root.querySelector('input:checked')?.value) ?? o.colours[0];
  let shown = tint(chosen.hex), frame = 0, renders = null, loadedFor = null, dead = false;

  const isTall = () => root.querySelector('.room').currentSrc.endsWith(o.pictures.tall);

  async function ready() {
    const tall = isTall();
    if (loadedFor !== tall) {
      loadedFor = tall;
      renders = Promise.all([load(base + o.pictures.black[+tall]), load(base + o.pictures.white[+tall])])
        .then(([a, b]) => ({ draw: mixer(canvas, a, b), sample: sampler(a, b) }));
      renders.catch(() => { loadedFor = null; });
    }
    return renders;
  }

  function inks(sample) {
    const box = art.getBoundingClientRect();
    for (const part of root.querySelectorAll('.nav b, .nav ul, .copy')) {
      const r = part.getBoundingClientRect();
      const [dark, light] = sample({ left: (r.left - box.left) / box.width, right: (r.right - box.left) / box.width, top: (r.top - box.top) / box.height, bottom: (r.bottom - box.top) / box.height }, shown);
      part.dataset.ink = inkFor(dark, light).name;
    }
  }

  async function paint(colour, animate) {
    chosen = colour;
    cta.textContent = fill(o.order.label, colour.name);
    cta.href = fill(o.order.href, colour.name.toLowerCase());
    let draw, sample;
    try {
      ({ draw, sample } = await ready());
    } catch (error) {
      status.textContent = 'The wall could not be repainted. The colour is still chosen.';
      console.warn(error);
      return;
    }
    if (dead || chosen !== colour) return;
    cancelAnimationFrame(frame);
    const from = shown, to = tint(colour.hex);
    const length = animate && !reducedMotion() ? 900 : 0;
    const started = performance.now();
    const step = (now) => {
      const t = length ? Math.min(1, Math.max(0, (now - started) / length)) : 1;
      const eased = t * t * (3 - 2 * t);
      shown = from.map((v, i) => v + (to[i] - v) * eased);
      draw(shown);
      canvas.hidden = false;
      inks(sample);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(started);
  }

  on(root, 'change', (event) => {
    if (event.target.name !== 'paint') return;
    const colour = o.colours.find((c) => c.name === event.target.value);
    status.textContent = `${colour.name} is on the wall.`;
    paint(colour, true);
    kit.emit('change', { ...colour });
  });
  on(cta, 'click', () => kit.emit('order', { ...chosen }));
  const room = root.querySelector('.room');
  // The window may change shape, and with it the render: mix again from the new pair.
  on(room, 'load', () => { if (loadedFor !== null && loadedFor !== isTall()) { canvas.hidden = true; paint(chosen, false); } });
  const resize = new ResizeObserver(() => { renders?.then(({ sample }) => !dead && inks(sample)).catch(() => {}); });
  resize.observe(root);
  kit.add(() => { dead = true; cancelAnimationFrame(frame); resize.disconnect(); });
  const first = () => { if (!dead) paint(chosen, false); };
  if (room.complete) first(); else on(room, 'load', first, { once: true });

  return {
    destroy: () => kit.destroy(),
    select(name) {
      const input = [...root.querySelectorAll('input[name="paint"]')].find((i) => i.value === name);
      if (!input) return false;
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
  };
}
