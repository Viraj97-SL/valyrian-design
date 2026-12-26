/**
 * Balloon words: any short word as foil or latex balloons on strings, floating in front of a coloured studio wall.
 *
 *   const balloons = mount(element, { word: 'OPEN', material: 'foil', colors: ['#f0317a', '#ff7a1a'], wall: '#f4b8a4' });
 *   element.addEventListener('balloon-words:bump', e => e.detail);   // { a, b, force }: two letters met
 *   balloons.update({ word: 'SOON' }); balloons.push(1); balloons.destroy();
 *
 * How it works, the parts that matter:
 *  1. The letters are really inflated. A glyph becomes a flat sheet of small triangles that cannot stretch, welded along
 *     its outline, and pressure is let in. The sheet has to shorten somewhere, so it puckers along the weld, exactly
 *     as foil does. It takes a worker a few hundred milliseconds per letter. Latex is the same sheet, allowed to stretch.
 *  2. The foil is a mirror. The studio (two lamps, a strip light, a dark room, the wall) is a function, asked once per pixel
 *     along the reflected ray. The ray also walks through the height map of the next letter, so neighbours see each other.
 *  3. The shadow on the wall is the same height map, looked up on the way to the lamp and blurred by its distance.
 *  4. The letters bump by their true outlines, are held by a string from below, and dent where they are touched.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 8, TILE = 128, HALF = .82, WALL = -.62;

/* ------------------------------------------------------------------ the sheet, runs in a worker: no outside names */
function inflate({ w, h, a, px, foil, step, tile, half }) {
  const T0 = performance.now(), N = w * h, m = Float32Array.from(a, v => v / 255), t = new Float32Array(N);
  const blur = (A, W, H, r) => { let s = A, d = new Float32Array(W * H); for (let k = 0; k < 3; k++) for (const [st, len, rows, jump] of [[1, W, H, W], [W, H, W, 1]]) { for (let l = 0; l < rows; l++) { const o = l * jump; let q = 0; for (let i = -r; i <= r; i++) q += s[o + Math.min(len - 1, Math.max(0, i)) * st]; for (let i = 0; i < len; i++) { d[o + i * st] = q / (2 * r + 1); q += s[o + Math.min(len - 1, i + r + 1) * st] - s[o + Math.max(0, i - r) * st]; } } [s, d] = [d, s]; } return s; };
  /** Distance to the nearest place where on(i) is true, in cells (Felzenszwalb and Huttenlocher). */
  const far = (on, W, H) => { const f = new Float32Array(W * H), n = Math.max(W, H), v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(n); for (let i = 0; i < W * H; i++) f[i] = on(i) ? 0 : 1e9; for (const [st, len, rows, jump] of [[1, W, H, W], [W, H, W, 1]]) for (let l = 0; l < rows; l++) { const o = l * jump; let k = 0; v[0] = 0; z[0] = -1e12; z[1] = 1e12; for (let i = 0; i < len; i++) g[i] = f[o + i * st]; for (let q = 1; q < len; q++) { let s; do { s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e12; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; f[o + q * st] = (q - v[k]) ** 2 + g[v[k]]; } } return f.map(Math.sqrt); };
  const soft = blur(m, w, h, Math.round(px * .018)), inn = far(i => soft[i] < .5, w, h), out = far(i => soft[i] >= .5, w, h); for (let i = 0; i < N; i++) t[i] = (inn[i] - out[i]) / px; const sd = blur(t, w, h, 1);
  const D = (x, y) => { x = Math.min(w - 1.01, Math.max(0, x)); y = Math.min(h - 1.01, Math.max(0, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i; return (sd[k] * (1 - u) + sd[k + 1] * u) * (1 - v) + (sd[k + w] * (1 - u) + sd[k + w + 1] * u) * v; };
  // triangles, with the grid pulled onto the outline of the weld
  const weld = foil ? .026 : 0, sp = step * px, dy = sp * .8660254, cols = Math.ceil(w / sp) + 1, rows = Math.ceil(h / dy), id = new Int32Array(cols * rows).fill(-1), P = [], S = [];
  const at = (i, j) => { let x = (i + (j & 1) * .5) * sp, y = j * dy, d = D(x, y); for (const edge of [-weld, 0]) if (Math.abs(d - edge) < step * (edge ? .5 : foil ? .34 : .5)) for (let k = 0; k < 3; k++) { const gx = D(x + 1, y) - D(x - 1, y), gy = D(x, y + 1) - D(x, y - 1), g = Math.hypot(gx, gy) || 1, e = (edge - d) * px; x += gx / g * e; y += gy / g * e; d = D(x, y); if (k === 2) d = edge; } return [x, y, d]; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [x, y, d] = at(i, j); if (d >= -weld - 1e-6) { id[j * cols + i] = S.length; P.push((x - w / 2) / px, (h / 2 - y) / px, 0); S.push(d); } }
  const I = [], tri = (p, q, r) => { if (p < 0 || q < 0 || r < 0) return; const x = (P[p * 3] + P[q * 3] + P[r * 3]) / 3, y = (P[p * 3 + 1] + P[q * 3 + 1] + P[r * 3 + 1]) / 3; if (D(x * px + w / 2, h / 2 - y * px) < -weld) return; I.push(p, r, q); };
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const p = j * cols + i, o = j & 1; if (o) { tri(id[p], id[p + 1], id[p + cols + 1]); tri(id[p], id[p + cols + 1], id[p + cols]); } else { tri(id[p], id[p + 1], id[p + cols]); tri(id[p + 1], id[p + cols + 1], id[p + cols]); } }
  const n = S.length, p = Float32Array.from(P), q = p.slice(), nr = new Float32Array(n * 3), nt = I.length / 3, seen = new Set(), E = [];
  for (let k = 0; k < I.length; k += 3) for (const [u, v] of [[I[k], I[k + 1]], [I[k + 1], I[k + 2]], [I[k + 2], I[k]]]) { const key = u < v ? u * n + v : v * n + u; if (!seen.has(key)) { seen.add(key); E.push([u, v]); } }
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let k = E.length; k-- > 1;) { const l = rnd() * (k + 1) | 0; [E[k], E[l]] = [E[l], E[k]]; }
  const e = Int32Array.from(E.flat()), L = new Float32Array(E.length), deg = new Float32Array(n); E.forEach(([u, v], k) => { L[k] = Math.hypot(p[u * 3] - p[v * 3], p[u * 3 + 1] - p[v * 3 + 1]); deg[u]++; deg[v]++; }); for (let i = 0; i < n; i++) deg[i] ||= 1;
  const normals = () => { nr.fill(0); for (let k = 0; k < I.length; k += 3) { const A = I[k] * 3, B = I[k + 1] * 3, C = I[k + 2] * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [A, B, C]) { nr[o] += x; nr[o + 1] += y; nr[o + 2] += z; } } };
  if (foil) for (let i = 0; i < n; i++) if (S[i] > 1e-6) q[i * 3 + 2] = p[i * 3 + 2] = rnd() * step * .3;
  const lap = new Float32Array(n * 3), rounds = foil ? 280 : 260, grow = foil ? 1 : 1.22, press = foil ? .20 : .075;
  for (let it = 0; it < rounds; it++) {
    normals(); const f = press * Math.min(1, it / 60) / step / 60, keep = it > rounds - 60 ? .90 : .985;
    for (let i = 0; i < n; i++) { const o = i * 3, on = S[i] > 1e-6 ? f : 0; for (let c = 0; c < 3; c++) { const v = (p[o + c] - q[o + c]) * keep; q[o + c] = p[o + c]; p[o + c] += v + nr[o + c] * on; } }
    for (let g = 0; g < 2; g++) for (let k = 0; k < L.length; k++) { const A = e[k * 2] * 3, B = e[k * 2 + 1] * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, d = l - L[k] * grow, s = (d > 0 ? .5 : foil ? .30 : .02) * d / l; p[A] += x * s; p[A + 1] += y * s; p[A + 2] += z * s; p[B] -= x * s; p[B + 1] -= y * s; p[B + 2] -= z * s; }
    // a little stiffness against folds smaller than the sheet can show
    lap.fill(0); for (let k = 0; k < L.length; k++) { const A = e[k * 2] * 3, B = e[k * 2 + 1] * 3; for (let c = 0; c < 3; c++) { lap[A + c] += p[B + c]; lap[B + c] += p[A + c]; } }
    const st = foil ? (it > rounds - 50 ? .06 : .022) : .2; for (let i = 0; i < n; i++) { const o = i * 3; if (S[i] > 1e-6) for (let c = 0; c < 3; c++) p[o + c] += (lap[o + c] / deg[i] - p[o + c]) * st; if (S[i] <= 1e-6) { p[o + 2] = 0; if (!foil) { p[o] = P[o]; p[o + 1] = P[o + 1]; } } else if (p[o + 2] < 0) p[o + 2] = 0; }
  }
  // one split of every triangle, so that reflections run smoothly
  normals(); const nl = i => Math.hypot(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]) || 1; for (let i = 0; i < n; i++) { const l = nl(i); for (let c = 0; c < 3; c++) nr[i * 3 + c] /= l; }
  if (!foil) for (let i = 0; i < n; i++) if (S[i] <= 1e-6) { nr[i * 3 + 2] = 0; const l = nl(i); nr[i * 3] /= l; nr[i * 3 + 1] /= l; }
  const mid = new Map(), V = [], push = (o, d) => { V.push(p[o * 3], p[o * 3 + 1], p[o * 3 + 2], nr[o * 3], nr[o * 3 + 1], nr[o * 3 + 2], d); }; for (let i = 0; i < n; i++) push(i, S[i]);
  const half2 = (u, v) => { const key = u < v ? u * n + v : v * n + u; let k = mid.get(key); if (k === undefined) { k = V.length / 7; mid.set(key, k); const A = u * 7, B = v * 7, d = [0, 1, 2].map(c => V[B + c] - V[A + c]), na = d[0] * V[A + 3] + d[1] * V[A + 4] + d[2] * V[A + 5], nb = d[0] * V[B + 3] + d[1] * V[B + 4] + d[2] * V[B + 5]; const out = [0, 1, 2].map(c => (V[A + c] + V[B + c]) / 2 + (nb * V[B + 3 + c] - na * V[A + 3 + c]) / 8), m = [0, 1, 2].map(c => V[A + 3 + c] + V[B + 3 + c]), l = Math.hypot(...m) || 1; V.push(...out, ...m.map(x => x / l), (V[A + 6] + V[B + 6]) / 2); } return k; };
  const J = []; for (let k = 0; k < I.length; k += 3) { const [A, B, C] = [I[k], I[k + 1], I[k + 2]], x = half2(A, B), y = half2(B, C), z = half2(C, A); J.push(A, x, z, x, B, y, z, y, C, x, y, z); }
  // where the sheet is too long for its new shape it gathers into creases that run straight in from the weld
  if (foil) {
    let sq = new Float32Array(n), c = new Float32Array(n); for (let k = 0; k < L.length; k++) { const A = e[k * 2], B = e[k * 2 + 1], s = 1 - Math.hypot(p[A * 3] - p[B * 3], p[A * 3 + 1] - p[B * 3 + 1], p[A * 3 + 2] - p[B * 3 + 2]) / (L[k] + 1e-5); for (const v of [A, B]) if (s > sq[v]) sq[v] = s; } for (let g = 0; g < 14; g++) { c.fill(0); for (let k = 0; k < L.length; k++) { c[e[k * 2]] += sq[e[k * 2 + 1]]; c[e[k * 2 + 1]] += sq[e[k * 2]]; } for (let i = 0; i < n; i++) c[i] = (c[i] / deg[i] + sq[i]) / 2; [sq, c] = [c, sq]; }
    const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const nv = V.length / 7, from = new Float32Array(nv * 3); for (let i = 0; i < n; i++) from.set([P[i * 3], P[i * 3 + 1], sq[i]], i * 3); for (const [key, k] of mid) { const a = Math.floor(key / n), b = key % n; for (let c = 0; c < 3; c++) from[k * 3 + c] = (from[a * 3 + c] + from[b * 3 + c]) / 2; }
    for (let i = 0; i < nv; i++) { const o = i * 7, d = V[o + 6], x = from[i * 3] * px + w / 2, y = h / 2 - from[i * 3 + 1] * px, gx = D(x + 1.5, y) - D(x - 1.5, y), gy = D(x, y + 1.5) - D(x, y - 1.5), g = Math.hypot(gx, gy) || 1, fx = x / px - gx / g * d, fy = y / px - gy / g * d; // the nearest point of the weld: everything on one line inwards shares it
      const wide = noise(fx * 3.1 + 5, fy * 3.1), f = 15 + 9 * wide, a = Math.abs(noise(fx * f, fy * f) * 2 - 1), b = Math.abs(noise(fx * f * 2.3 + 9, fy * f * 2.3) * 2 - 1), reach = .05 + .20 * noise(fx * 9 + 40, fy * 9) ** 2 * (1 + wide), q = Math.max(0, d), env = smooth(-.012, .03, d) * Math.exp(-q / reach * 1.5), amp = Math.min(.034, Math.sqrt(Math.max(0, from[i * 3 + 2])) * .062);
      const s = amp * env * ((Math.pow(a, .7) - .55) + (b - .5) * .35 * Math.exp(-q / .035)); V[o] += V[o + 3] * s; V[o + 1] += V[o + 4] * s; if (d > 1e-6) V[o + 2] = Math.max(0, V[o + 2] + V[o + 5] * s); const pull = amp * .45 * (a - .5) * smooth(.05, 0, d); V[o] += gx / g * -pull; V[o + 1] += gy / g * pull; }
    for (let i = 0; i < V.length; i += 7) V[i + 3] = V[i + 4] = V[i + 5] = 0; for (let k = 0; k < J.length; k += 3) { const [A, B, C] = [J[k] * 7, J[k + 1] * 7, J[k + 2] * 7], ux = V[B] - V[A], uy = V[B + 1] - V[A + 1], uz = V[B + 2] - V[A + 2], vx = V[C] - V[A], vy = V[C + 1] - V[A + 1], vz = V[C + 2] - V[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [A, B, C]) { V[o + 3] += x; V[o + 4] += y; V[o + 5] += z; } } for (let i = 0; i < V.length; i += 7) { const l = Math.hypot(V[i + 3], V[i + 4], V[i + 5]) || 1; V[i + 3] /= l; V[i + 4] /= l; V[i + 5] /= l; }
  }
  // centre it, and draw it into a small map: slope, height, cover
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < V.length; i += 7) { x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); y0 = Math.min(y0, V[i + 1]); y1 = Math.max(y1, V[i + 1]); } const ox = (x0 + x1) / 2, oy = (y0 + y1) / 2; let zm = 0; for (let i = 0; i < V.length; i += 7) { V[i] -= ox; V[i + 1] -= oy; zm = Math.max(zm, V[i + 2]); }
  const T = tile * 2, F = new Float32Array(T * T * 4), k2 = T / (2 * half); for (let k = 0; k < I.length; k += 3) { const v = [0, 1, 2].map(c => { const o = I[k + c] * 7; return [(V[o] + half) * k2, (V[o + 1] + half) * k2, V[o + 2], V[o + 3], V[o + 4]]; }), [A, B, C] = v, ar = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(ar) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(T - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(T - 1, Math.max(A[0], B[0], C[0])); x++) { const u = x + .5, s = y + .5, b = ((u - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (s - A[1])) / ar, c = ((B[0] - A[0]) * (s - A[1]) - (u - A[0]) * (B[1] - A[1])) / ar; if (b < -.01 || c < -.01 || b + c > 1.01) continue; const o = (y * T + x) * 4, a0 = 1 - b - c, z = a0 * A[2] + b * B[2] + c * C[2]; if (F[o + 3] && F[o + 2] > z) continue; F[o] = a0 * A[3] + b * B[3] + c * C[3]; F[o + 1] = a0 * A[4] + b * B[4] + c * C[4]; F[o + 2] = z; F[o + 3] = 1; } }
  const map = new Uint8Array(tile * tile * 4), cov = new Float32Array(tile * tile); for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) { const s = [0, 0, 0, 0]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let c = 0; c < 4; c++) s[c] += F[((y * 2 + j) * T + x * 2 + i) * 4 + c] / 4; const o = y * tile + x; cov[o] = s[3]; const g = s[3] || 1; map.set([(s[0] / g * .5 + .5) * 255, (s[1] / g * .5 + .5) * 255, Math.min(255, s[2] / g * 510), s[3] * 255], o * 4); }
  const din = far(i => cov[i] < .5, tile, tile), dout = far(i => cov[i] >= .5, tile, tile), sdf = din.map((v, i) => (v - dout[i]) * 2 * half / tile), rim = []; for (let y = 1; y < tile - 1; y++) for (let x = 1; x < tile - 1; x++) { const o = y * tile + x; if (cov[o] >= .5 && (cov[o - 1] < .5 || cov[o + 1] < .5 || cov[o - tile] < .5 || cov[o + tile] < .5) && (x * 7 + y * 3) % 5 === 0) rim.push(((x + .5) / tile * 2 - 1) * half, ((y + .5) / tile * 2 - 1) * half); }
  let bx = 0, by = 9; for (const k of J) { const i = k * 7; const s = V[i + 1] + Math.abs(V[i]) * .55; if (s < by) { by = s; bx = i; } }
  return { ms: performance.now() - T0, verts: new Float32Array(V), index: new Uint32Array(J), map, sdf, rim: new Float32Array(rim), w: x1 - x0, h: y1 - y0, deep: zm, tail: [V[bx], V[bx + 1] + .012] };
}

/* ------------------------------------------------------------------ the studio */
const LIB = /* glsl */`#version 300 es
precision highp float; precision highp sampler2DArray;
#define N ${MAX}
#define HALF ${HALF}
#define WALL (${WALL.toFixed(2)})
uniform sampler2DArray tMap; uniform vec3 uPos[N], uTint[N]; uniform mat3 uRot[N]; uniform int uCount; uniform vec3 uWall, uEye; uniform float uTime, uFoil;
const vec3 LAMP=vec3(-3.1,3.3,3.9);
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
// light falling on the wall: the big lamp from the upper left, with its own soft edge
float falls(vec2 p){ vec3 l=LAMP-vec3(p,WALL); float d2=dot(l,l); return 34.*l.z*max(0.,dot(l,normalize(vec3(.60,-.62,-.80))*-1.))/(d2*d2)*2.0; }
vec3 plaster(vec2 p){ float k=falls(p); return uWall*(k*vec3(1.05,1.,.93)+vec3(.115,.12,.14)); }
float panel(vec3 p,vec3 d,vec3 c,vec3 u,vec3 v,vec2 s,float soft){ vec3 n=cross(u,v); float k=dot(c-p,n)/dot(d,n); if(k<0.) return 0.; vec3 q=p+d*k-c; vec2 a=s-abs(vec2(dot(q,u),dot(q,v))); vec2 e=smoothstep(-soft,soft,a); return e.x*e.y; }
/** What a ray from p in direction d sees of the room, without the balloons. */
vec3 room(vec3 p,vec3 d,float soft){
  if(d.z<-.02){ float k=(WALL-p.z)/d.z; vec2 q=p.xy+d.xy*k; if(length(q)<9.) return plaster(q)*mix(1.,.45,smoothstep(3.,8.,length(q))); }
  // the unlit half of the studio: warm floor, dark ceiling, a little light from the wall on everything
  vec3 c=mix(vec3(.030,.031,.036),uWall*.12+vec3(.03),smoothstep(.25,-.7,d.y)); c+=uWall*.20*smoothstep(.55,-.05,d.z);
  { float k=(9.-p.z)/max(d.z,.05); vec2 q=p.xy+d.xy*k; c+=vec3(.62,.60,.60)*smoothstep(6.5,-1.,q.y)*smoothstep(-4.5,-2.5,q.y)*smoothstep(-7.5,-2.,q.x)*(1.35-1.1*smoothstep(-2.,7.,q.x))*step(0.,d.z)*(1.-.88*smoothstep(1.3,.8,length((q-vec2(.9,-.9))*vec2(1.,.40)))); }  // a big grey sheet behind the camera, with someone standing in front of it
  vec3 u=normalize(vec3(.78,0.,.62)), n=normalize(vec3(.60,-.62,-.80)), v=normalize(cross(n,u));
  float key=panel(p,d,LAMP,u,v,vec2(1.75,1.35),.035+soft); if(key>0.) c=mix(c,vec3(13.,12.7,12.)*(1.-.35*smoothstep(.2,2.2,length(p+d*(dot(LAMP-p,n)/dot(d,n))-LAMP))),key);
  c=mix(c,vec3(3.4,3.6,4.0),panel(p,d,vec3(4.6,.5,1.9),normalize(vec3(-.36,0.,.93)),vec3(0,1,0),vec2(.34,2.7),.03+soft));   // strip light, right
  c=mix(c,vec3(1.15,1.1,1.05),panel(p,d,vec3(.4,5.2,.8),vec3(1,0,0),vec3(0,0,1),vec2(2.6,.75),.35+soft));                       // white card overhead
  c=mix(c,vec3(.42,.40,.38),panel(p,d,vec3(1.2,-4.6,2.2),vec3(1,0,0),vec3(0,0,1),vec2(3.4,1.5),.8+soft));                       // light bouncing off the floor
  return c; }
vec4 tile(int i,vec2 q,float lod){ vec2 u=q/(2.*HALF)+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec4(0.); return textureLod(tMap,vec3(u,float(i)),lod); }
vec3 film(vec3 t,float c){ return t+(1.-t)*pow(1.-clamp(c,0.,1.),5.); }
/** The same, with the other letters in it. */
vec3 seen(vec3 p,vec3 d,int me,float soft){
  float best=9.; vec3 hit=vec3(0.),nn=vec3(0.); int who=-1;
  for(int j=0;j<uCount;j++){ if(j==me) continue; vec3 c=uPos[j]-p; float b=dot(c,d); if(b<0.||dot(c,c)-b*b>.62) continue;
    vec3 o=(p-uPos[j])*uRot[j], e=d*uRot[j]; const float Z=.24; float t0=0.,t1=4.; vec3 iv=1./(e+1e-5), a=(-vec3(HALF,HALF,Z)-o)*iv, g=(vec3(HALF,HALF,Z)-o)*iv, lo=min(a,g), hi=max(a,g); t0=max(max(lo.x,lo.y),max(lo.z,0.)); t1=min(hi.x,min(hi.y,hi.z)); if(t1<=t0||t0>best) continue;
    float pd=1.,pt=t0; for(int k=0;k<9;k++){ float t=mix(t0,t1,(float(k)+.5)/9.); vec3 q=o+e*t; vec4 m=tile(j,q.xy,1.); float f=m.a<.5?.3:abs(q.z)-m.z*.5; if(f<0.){ t=mix(pt,t,clamp(pd/(pd-f),0.,1.)); if(t<best){ best=t; who=j; q=o+e*t; m=tile(j,q.xy,1.); vec2 s=m.xy*2.-1.; nn=uRot[j]*vec3(s,sign(q.z)*sqrt(max(.02,1.-dot(s,s)))); hit=p+d*t; } break; } pd=f; pt=t; } }
  if(who<0) return room(p,d,soft);
  float c=max(0.,-dot(d,nn)); vec3 far=room(hit,reflect(d,nn),.12); if(uFoil>.5) return far*film(uTint[who],c)*.9;
  float k=max(0.,dot(nn,normalize(LAMP-hit))); return uTint[who]*(k*1.5+.35)+far*.05; }
/** How much of the big lamp a point behind the letters still sees. */
float shade(vec3 p,float spin,float wide){ float s=1.; vec3 l=LAMP-p; for(int i=0;i<uCount;i++){ float k=(uPos[i].z-p.z)/l.z; if(k<=0.) continue; vec3 q=(p+l*k-uPos[i])*uRot[i]; if(dot(q.xy,q.xy)>1.5) continue; float r=k*wide, a=0.; for(int j=0;j<7;j++){ float g=float(j)*2.39996+spin; a+=tile(i,q.xy+vec2(cos(g),sin(g))*r*sqrt((float(j)+.3)/7.),clamp(log2(r*60.)-.6,0.,5.)).a; } s*=1.-a/7.; } return s; }
vec3 finish(vec3 c,vec2 uv,vec2 px){ vec2 q=uv-.5; c*=1.-.42*smoothstep(.25,.95,length(q*vec2(1.1,1.))); c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c=pow(c,vec3(1./2.2)); return c+(h2(px+fract(uTime)*77.)-.5)*.014; }
`;
const BACK_V = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,.9999,1.); }`;
const BACK_F = LIB + /* glsl */`in vec2 vUv; out vec4 frag; uniform vec2 uView; uniform float uDist;
void main(){ vec3 d=normalize(vec3((vUv-.5)*uView,-uDist)); vec3 p=uEye+d*((WALL-uEye.z)/d.z);
  // rolled paint: a fine skin that only shows where the light rakes it
  vec2 q=p.xy*46.; float e=.7, b=n2(q)*.6+n2(q*2.3)*.4, bx=(n2(q+vec2(e,0))*.6+n2(q*2.3+vec2(e*2.3,0))*.4-b), by=(n2(q+vec2(0,e))*.6+n2(q*2.3+vec2(0,e*2.3))*.4-b); float skin=1.+(bx*-.055+by*.055)*1.4;
  vec3 c=vec3(0.); float s=shade(p,h2(gl_FragCoord.xy)*6.28,.52); float ao=0.; vec3 glow=vec3(0.);
  for(int i=0;i<uCount;i++){ vec2 r=p.xy-uPos[i].xy; float a=tile(i,r*.86,4.2).a; float near=clamp(1.-(uPos[i].z-p.z-.25)*.9,.15,1.); ao+=a*near; vec2 g=r-vec2(-.22,.16); glow+=uTint[i]*exp(-dot(g,g)*2.6); }
  float k=falls(p.xy); vec3 amb=vec3(.115,.12,.14)*exp(-ao*.75); c=uWall*(k*s*skin*vec3(1.05,1.,.93)+amb+glow*.055+uWall*(1.-s)*k*.07);
  c+=k*s*.012; frag=vec4(finish(c,vUv,gl_FragCoord.xy),1.); }`;
const SKIN_V = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aSeam; uniform mat4 uVP; uniform mat3 uR; uniform vec3 uAt; uniform float uSide; uniform vec4 uDent; out vec3 vP,vN,vL; out float vSeam;
void main(){ vec3 p=aPos,n=aNor; vec2 d=p.xy-uDent.xy; float g=uDent.z*exp(-dot(d,d)/uDent.w)*smoothstep(0.,.10,p.z); if(uSide>0.){ p.z-=g; n.xy-=2.*d/uDent.w*g*n.z; } // pressing pushes the front in
  p.z*=uSide; n.z*=uSide; vL=p; vP=uAt+uR*p; vN=uR*n; vSeam=aSeam; gl_Position=uVP*vec4(vP,1.); }`;
const SKIN_F = LIB + /* glsl */`in vec3 vP,vN,vL; in float vSeam; out vec4 frag; uniform vec2 uRes; uniform int uMe; uniform float uRound;
void main(){ vec3 v=normalize(uEye-vP), n=normalize(vN); vec3 t=uTint[uMe]; vec3 c; float nv=dot(n,v); if(nv<.02) n=normalize(n+v*(.02-nv)); nv=clamp(dot(n,v),0.,1.);
  if(uFoil>.5){
    float weld=smoothstep(.003,-.003,vSeam);
    // the film is not a perfect mirror: a slow swell, and fine creases near the weld
    vec2 q=vL.xy*9.; vec3 w=vec3(n2(q)-.5,n2(q+7.7)-.5,0.); vec2 q2=vL.xy*58.; w+=vec3(n2(q2)-.5,n2(q2+3.1)-.5,0.)*(.10+.9*weld)*exp(-max(0.,vSeam)*26.); n=normalize(n+w*.05*(1.+weld*3.));
    if(weld>.01){ float g=sin((vL.x+vL.y)*520.)*sin((vL.x-vL.y)*520.); n=normalize(n+vec3(g*.015,g*.01,0.)*weld*smoothstep(3.,1.,fwidth(vL.x)*520.)); }
    vec3 r=reflect(-v,n); float cav=mix(.45,1.,smoothstep(-.004,.035,abs(vSeam)))*mix(1.,.8,weld); 
    vec3 m=seen(vP+n*.004,r,uMe,.0); c=m*film(t,nv)*cav;
    vec3 l=normalize(LAMP-vP); c+=t*.05*max(0.,dot(n,l))*3.; c+=room(vP,r,.02)*.045;                                      // a trace of haze in the lacquer
  } else {
    vec3 l=normalize(LAMP-vP), r=reflect(-v,n); float d=dot(n,l), wrap=max(0.,(d+.35)/1.35); float s=1.; 
    vec3 T=pow(max(t,vec3(.012)),vec3(.40+.55/max(nv,.2)));                                                                     // rubber seen edge on is thicker, so darker and richer
    vec3 behind=plaster(vP.xy+refract(-v,n,.98).xy*.3);                                                                       // the wall shines through the middle
    float inner=pow(max(0.,dot(n,normalize(vec3(-l.x,-l.y,.55)))),7.);                        // light gathered on the far side
    c=T*(wrap*wrap*1.9+.12)+T*behind*.38+T*inner*.9; float f=.035+.965*pow(1.-nv,5.); c+=seen(vP+n*.004,r,uMe,.02)*f*1.2; }
  frag=vec4(finish(c,gl_FragCoord.xy/uRes,gl_FragCoord.xy),1.); }`;
const LINE_V = `#version 300 es
layout(location=0) in vec2 aK; uniform vec3 uA,uB,uC; uniform mat4 uVP; uniform float uWide,uFlat; uniform vec3 uLamp; out vec2 vK; out vec3 vP;
void main(){ float k=aK.x; vec3 p=mix(mix(uA,uC,k),mix(uC,uB,k),k), t=normalize(mix(uC-uA,uB-uC,k)); vec3 s=normalize(cross(t,vec3(0,0,1))); if(uFlat>.5){ p+=(p-uLamp)*((${WALL.toFixed(2)}+.002-p.z)/(p.z-uLamp.z)); } p+=s*aK.y*uWide; vK=vec2(k*length(uB-uA),aK.y); vP=p; gl_Position=uVP*vec4(p,1.); }`;
const LINE_F = LIB + /* glsl */`in vec2 vK; in vec3 vP; out vec4 frag; uniform vec2 uRes; uniform float uFlat; uniform vec3 uCord;
void main(){ if(uFlat>.5){ float a=.26*(1.-smoothstep(.0,1.,abs(vK.y)))*smoothstep(0.,.25,vK.x); frag=vec4(uWall*uWall*.12,a); return; }
  float x=vK.y, tw=sin(vK.x*150.+x*2.4); vec3 n=normalize(vec3(x,tw*.35,sqrt(max(0.,1.-x*x))+.05)); float d=max(0.,dot(n,normalize(LAMP-vP))); vec3 c=uCord*(d*1.25*falls(vP.xy)+.13)*(.72+.28*tw); frag=vec4(finish(c,gl_FragCoord.xy/uRes,gl_FragCoord.xy),smoothstep(1.,.7,abs(x))); }`;

const CSS = `
@font-face{font-family:"Balloon Words";src:url("${url('gabarito.woff2')}") format("woff2");font-weight:400 900;font-display:block}
.bw{position:relative;overflow:hidden;background:center/cover no-repeat;-webkit-user-select:none;user-select:none}
.bw canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.bw-hit{position:absolute;padding:0;margin:0;border:0;background:none;outline:0;border-radius:28px;cursor:grab;touch-action:pan-y;-webkit-tap-highlight-color:transparent}.bw-hit:active{cursor:grabbing}
.bw-hit:focus-visible{outline:3px solid #1c1014;outline-offset:6px;box-shadow:0 0 0 6px #fff9}
.bw-word{position:absolute;inset:0;display:grid;place-items:center;margin:0;font:900 min(24vw,46vh)/1 "Balloon Words",system-ui,sans-serif;pointer-events:none;color:transparent}
.bw.flat .bw-word{color:#3b0d1d;text-shadow:.03em .06em .08em #0003}`;
const LINEAR = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

/**
 * Smooth in motion, sharp at rest. Slow frames lower the resolution, but only while something moves and never in the first
 * second, when shaders compile; 0.3 s after it comes to rest every pixel is back, and pictures at rest are rationed.
 */
function pacer(fps = 30, heavy = true) {
  let age = 0, still = 0, run = 0, low = 1, was = 1, n = 0, bad = 0, sum = 0, mean = 0, given = false, shown = 0, gap = 0, late = 0, back = 9;
  const P = {
    scale: 1, get calm() { return P.scale === 1; },
    /** Pixels per CSS pixel: 2 at most, 1.5 for heavy shaders on a phone, and 2.6 million in all. */
    ratio(w, h, least = 0) { const phone = heavy && Math.min(innerWidth, innerHeight) < 600 && matchMedia('(pointer:coarse)').matches; return Math.min(Math.max(devicePixelRatio || 1, least), phone ? 1.5 : 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    /** Is the next picture at rest due? Slow machines get fewer of them. */
    due(now, every = Math.max(gap, 1000 / fps / low)) { if (now - shown < every - 4) return false; shown = now; return true; },
    /** After each picture: seconds since the last one, and whether anything moves. True when the size has to change. */
    tick(raw, moving, limit = 1 / 42) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw; run = moving ? run + raw : 0; back += raw;
      if (!moving || given || age < 1) n = bad = sum = 0;
      else { n++; sum += raw; if (raw > limit) bad++;
        if (n === 24 || sum > .7) { const m = sum / n; if (bad > n * .6) { if (mean && m > mean * .9 && m < .036) { low = was; given = true; } // fewer pixels did not help: the screen itself is slow
          else if (low > .5) { was = low; mean = m; low = Math.max(.5, low * Math.min(.85, Math.sqrt(limit * .7 / m))); } } n = bad = sum = 0; } }
      if (still > .6) { late = raw > Math.max(gap / 1000, 1 / fps / low) * 1.3 ? Math.max(0, late) + 1 : Math.min(0, late) - 1; // even that is too much: leave the machine half its time, and ask again later
        if (late > 3) { gap = Math.min(160, raw * 2000); late = 0; } else if (late < -24) { gap *= .6; late = 0; } }
      const want = moving ? run > (back < 2 ? .4 : .1) ? low : P.scale : still > .28 ? 1 : P.scale; if (want === P.scale) return false; if (!moving) back = 0; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { word='OPEN', material='foil' | 'latex', colors=['#e8336d'], wall='#f0936b', cord='#ffffff', sound=false, label='Push the balloons' }
 * Up to 8 letters; spaces leave a gap. Colours are used in turn. events: balloon-words:bump { a, b, force }
 */
export function mount(element, options = {}) {
  const o = { word: 'OPEN', material: 'foil', colors: ['#e8336d'], wall: '#f0936b', cord: '#ffffff', sound: false, label: 'Push the balloons', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('bw'); const css = make('style', ''); css.textContent = CSS; const text = make('span', 'bw-word'), btn = make('button', 'bw-hit'); btn.type = 'button'; element.append(css, text, btn);
  const say = () => { text.textContent = o.word; btn.setAttribute('aria-label', o.label); element.style.backgroundColor = o.wall; }; say();
  let dead = false, stage = null, renew = () => {}, shove = () => {};
  const api = { push: (dir = 1) => shove(dir), update(x) { Object.assign(o, x); say(); renew(); }, get word() { return o.word; }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, text, btn].forEach(n => n.remove()); element.classList.remove('bw', 'flat'); element.removeAttribute('style'); delete element.dataset.ready; } };
  const plain = () => { element.classList.add('flat'); Object.assign(btn.style, { inset: '20%' }); renew = shove = () => {}; return { destroy() {} }; };
  try { stage = build(); } catch (e) { console.warn('balloon-words: no WebGL, showing plain letters', e); stage = plain(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); element.insertBefore(canvas, text);
    let P = {}, up = false, tri, ribbon, atlas, shapes = [], sheets = new Map(); // sheets: inflated letters by character
    const program = (v, f) => { const p = gl.createProgram(), loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); return { p, at: n => loc[n] ??= gl.getUniformLocation(p, n), U(n, ...v) { const k = this.at(n); if (k) gl[`uniform${v.length}f`](k, ...v); } }; };
    function setup() {
      P = { back: program(BACK_V, BACK_F), skin: program(SKIN_V, SKIN_F), line: program(LINE_V, LINE_F) };
      tri = gl.createVertexArray(); gl.bindVertexArray(tri); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(P.back.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      ribbon = gl.createVertexArray(); gl.bindVertexArray(ribbon); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: 50 }, (_, i) => [(i >> 1) / 24, i & 1 ? 1 : -1]).flat()), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      if (shapes.length) shapes.forEach(s => { s.vao = null; });
    }
    setup();

    /* ---- letters: draw the glyph big, let the worker blow it up ---- */
    let worker = null, asks = new Map(), nr = 0, turnNo = 0;
    const blow = job => { if (worker === null) { try { const b = URL.createObjectURL(new Blob([`onmessage=e=>{const r=(${inflate})(e.data.job);postMessage({id:e.data.id,r},[r.verts.buffer,r.index.buffer])}`], { type: 'text/javascript' })); worker = new Worker(b); URL.revokeObjectURL(b); worker.onmessage = e => { asks.get(e.data.id)?.[0](e.data.r); asks.delete(e.data.id); }; worker.onerror = () => { worker = false; for (const [ok, j] of asks.values()) ok(inflate(j)); asks.clear(); }; } catch { worker = false; } } if (!worker) return new Promise(r => { setTimeout(() => r(inflate(job)), 0); }); return new Promise(ok => { asks.set(++nr, [ok, job]); worker.postMessage({ id: nr, job }); }); };
    function sheet(ch) {
      const foil = o.material !== 'latex', key = `${foil}${ch}`; if (sheets.has(key)) return sheets.get(key); const px = 200, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), size = px / .70; g.font = `900 ${size}px "Balloon Words",system-ui,sans-serif`; const m = g.measureText(ch), gw = Math.min(m.actualBoundingBoxLeft + m.actualBoundingBoxRight, px * 1.5), gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; c.width = Math.ceil(gw + px * .2); c.height = Math.ceil(gh + px * .2); g.font = `900 ${size}px "Balloon Words",system-ui,sans-serif`; g.lineJoin = 'round'; g.lineWidth = px * (foil ? .035 : .0); g.fillText(ch, m.actualBoundingBoxLeft + px * .1, m.actualBoundingBoxAscent + px * .1, px * 1.5); if (foil) g.strokeText(ch, m.actualBoundingBoxLeft + px * .1, m.actualBoundingBoxAscent + px * .1, px * 1.5);
      const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
      const p = blow({ w: c.width, h: c.height, a, px, foil, step: foil ? .0125 : .014, tile: TILE, half: HALF }); sheets.set(key, p); return p;
    }
    async function letters() {
      const mine = ++turnNo, chars = [...o.word].slice(0, 12), got = await Promise.all(chars.map(c => c.trim() ? sheet(c) : null)); if (dead || mine !== turnNo) return; const old = shapes; shapes = []; old.forEach(s => { if (s.vao) { gl.deleteVertexArray(s.vao); s.bufs.forEach(b => gl.deleteBuffer(b)); } });
      let gap = 0, k = 0; got.forEach((s, i) => { if (!s) { gap += .30; return; } if (k >= MAX) return; shapes.push({ s, ch: chars[i], gap, k, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: [0, 0, 0], w: [0, 0, 0], seed: k * 2.17 + 1, dent: [0, 0, 0, .02], dv: 0, dt: 0, tint: LINEAR(o.colors[k % o.colors.length]) }); gap = 0; k++; });
      fill(); layout(); shapes.forEach((b, i) => { b.x = b.hx; b.y = b.hy - (up && !calm.matches ? 1.6 + i * .25 : 0); b.z = b.hz; b.r = [...b.hr]; }); stir = 1; if (!up) ready(); else wake();
    }
    function fill() {
      if (atlas) gl.deleteTexture(atlas); atlas = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, TILE, TILE, MAX);
      shapes.forEach((b, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TILE, TILE, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.s.map); const v = b.vao = gl.createVertexArray(); gl.bindVertexArray(v); b.bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, b.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, b.s.verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.s.index, gl.STATIC_DRAW); [[3, 0], [3, 12], [1, 24]].forEach(([n, off], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, off); }); gl.bindVertexArray(null); });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    /* ---- where each letter wants to hang, and how close the camera stands ---- */
    const pace = pacer(), LENS = 5.4; let vw = 1, vh = 1, view = [4, 3], dist = 8, vp = new Float32Array(16), stir = 1, low = -1;
    function layout() {
      const a = vw / vh, n = shapes.length || 1, rows = a < .9 && n > 3 ? (n > 6 ? 3 : 2) : 1, per = Math.ceil(n / rows), wide = [];
      for (let r = 0; r < rows; r++) { let x = 0; const row = shapes.slice(r * per, (r + 1) * per); row.forEach((b, i) => { x += i ? .07 + b.gap : 0; b.lx = x + b.s.w / 2; x += b.s.w; }); wide.push(x); row.forEach((b, i) => { b.hx = b.lx - x / 2; b.hy = ((rows - 1) / 2 - r) * 1.08 + (row.length > 1 ? (((b.k * 7 + 3) % 5) / 4 - .5) * .11 : 0); b.hz = (((b.k * 3 + 1) % 4) / 3 - .5) * .16; b.hr = [.03 - ((b.k * 5) % 3) * .03, (((b.k * 5 + 2) % 7) / 6 - .5) * -.30, (((b.k * 3 + 2) % 5) / 4 - .5) * -.15]; }); }
      const w = Math.max(...wide, .8), h = rows * 1.08; const H = Math.max(w / .83 / a, h / (rows > 1 ? .56 : .50)); view = [H * a, H]; dist = LENS * Math.max(.7, H / 2.6); low = -H / 2 - .5;
    }
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); layout(); }

    /* ---- floating ---- */
    let t = 0, hand = { x: 9, y: 9, vx: 0, vy: 0, on: false }, hold = null, voice = null;
    const rot = r => { const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])]; return [cz * cy, sz * cy, -sy, cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx, cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]; };
    const depth = (s, x, y) => { const i = (x / HALF * .5 + .5) * TILE - .5, j = (y / HALF * .5 + .5) * TILE - .5; if (i < 1 || j < 1 || i > TILE - 3 || j > TILE - 3) return null; const a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * TILE + a, f = s.sdf, d = (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + TILE] * (1 - u) + f[k + TILE + 1] * u) * v, gx = f[k + 1] - f[k], gy = f[k + TILE] - f[k], l = Math.hypot(gx, gy) || 1; return [d, gx / l, gy / l]; };
    const local = (b, x, y) => { const c = Math.cos(b.r[2]), s = Math.sin(b.r[2]), X = x - b.x, Y = y - b.y; return [(X * c + Y * s) / Math.max(.3, Math.cos(b.r[1])), (-X * s + Y * c) / Math.max(.3, Math.cos(b.r[0]))]; };
    const at = (x, y, pad = .02) => { let best = null, top = -9; for (const b of shapes) { const [u, v] = local(b, x, y), d = depth(b.s, u, v); if (d && d[0] > -pad && b.z > top) { best = b; top = b.z; } } return best; };
    function step(dt) {
      t += dt; const n = 3, d = dt / n, soft = calm.matches; stir *= Math.exp(-dt * .9);
      for (let k = 0; k < n; k++) {
        for (const b of shapes) {
          const air = soft ? 0 : 1, sd = b.seed, bx = air * (.035 * Math.sin(t * .43) + .018 * Math.sin(t * .61 + sd)), by = air * .035 * Math.sin(t * .83 + sd * 1.7), bz = air * .05 * Math.sin(t * .47 + sd * 3.3);
          // the string holds from below: stiff up and down, loose sideways. Air is thick for something this light
          b.vx += (-(b.x - b.hx - bx) * 5.2 - b.vx * 2) * d; b.vy += (-(b.y - b.hy - by) * 17 - b.vy * 3.4) * d; b.vz += (-(b.z - b.hz - bz) * 5 - b.vz * 1.9) * d;
          const want = [b.hr[0] + air * .05 * Math.sin(t * .71 + sd) + b.vz * .10, b.hr[1] + air * .09 * Math.sin(t * .53 + sd * 1.9), b.hr[2] - (b.x - b.hx) * .22 + air * .03 * Math.sin(t * .67 + sd)]; for (let c = 0; c < 3; c++) b.w[c] += (-(b.r[c] - want[c]) * [15, 9, 15][c] - b.w[c] * [3, 2.3, 2.8][c]) * d;
          if (hold?.b === b) { b.vx += ((hold.x - hold.ox - b.x) * 60 - b.vx * 8) * d; b.vy += ((hold.y - hold.oy - b.y) * 60 - b.vy * 8) * d; b.vz += ((-.10 - b.z) * 30) * d; }
          b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d; for (let c = 0; c < 3; c++) b.r[c] = clamp(b.r[c] + b.w[c] * d, -.75, .75);
          const back = WALL + b.s.deep + .05; if (b.z < back) { b.z = back; if (b.vz < 0) b.vz *= -.45; }
          b.dv += (-(b.dent[2] - b.dt) * 420 - b.dv * 17) * d; b.dent[2] += b.dv * d;
        }
        // letters meet by their outlines
        for (let i = 0; i < shapes.length; i++) for (let j = i + 1; j < shapes.length; j++) { const A = shapes[i], B = shapes[j]; if (Math.hypot(A.x - B.x, A.y - B.y) > 1.5 || Math.abs(A.z - B.z) > .42) continue;
          let deep = 0, nx = 0, ny = 0, px = 0, py = 0, c = 0; for (const [a, b, s] of [[A, B, 1], [B, A, -1]]) { const cs = Math.cos(a.r[2]), sn = Math.sin(a.r[2]), cy = Math.cos(a.r[1]), R = a.s.rim; for (let q = 0; q < R.length; q += 2) { const u = R[q] * cy, x = a.x + u * cs - R[q + 1] * sn, y = a.y + u * sn + R[q + 1] * cs, [lx, ly] = local(b, x, y), h = depth(b.s, lx, ly); if (!h || h[0] <= 0) continue; const cb = Math.cos(b.r[2]), sb = Math.sin(b.r[2]), wx = h[1] * cb - h[2] * sb, wy = h[1] * sb + h[2] * cb; nx += wx * h[0] * s; ny += wy * h[0] * s; px += x * h[0]; py += y * h[0]; deep = Math.max(deep, h[0]); c += h[0]; } }
          const m = Math.hypot(nx, ny); if (!c || m < 1e-6) { A.touch && A.touch.delete(B); continue; } nx /= m; ny /= m; px /= c; py /= c; { const hx = A.hx - B.hx, hy = A.hy - B.hy, hl = Math.hypot(hx, hy) || 1, g = clamp(deep * 14, 0, 1); nx += (hx / hl - nx) * g; ny += (hy / hl - ny) * g; const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; } // pushed far into each other they part the way they are spelled
          const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny, slide = (B.vx - A.vx) * -ny + (B.vy - A.vy) * nx, F = Math.min(deep, .16) * 110 + Math.max(0, vn) * 5; // normal runs from A into B's inside, so it pushes A on and B back
          A.vx += nx * F * d; A.vy += ny * F * d; B.vx -= nx * F * d; B.vy -= ny * F * d; const zz = Math.sign(A.z - B.z || 1) * deep * 5 * d; A.vz += zz; B.vz -= zz;
          for (const [b, s] of [[A, 1], [B, -1]]) { b.w[2] += ((px - b.x) * ny - (py - b.y) * nx) * F * s * d * 3; b.w[1] += (px - b.x) * F * d * .9 * s; b.vx += -ny * slide * s * d * 1.2; b.vy += nx * slide * s * d * 1.2; }
          const met = (A.touch ??= new Set()).has(B), force = Math.max(0, vn) + Math.abs(slide) * .4; if (!met || force > .5) { if (!met && vn > .10) element.dispatchEvent(new CustomEvent('balloon-words:bump', { detail: { a: A.ch, b: B.ch, force: +vn.toFixed(2) }, bubbles: true })); if (force > .12) squeak(force, slide); } A.touch.add(B); }
      }
    }
    let idle = 0; // drifting is not moving: once at rest, it takes a little more to count as motion again
    const lively = () => { const k = idle ? 2 : 1, go = !!hold || shapes.some(b => Math.hypot(b.vx, b.vy, b.vz) > .15 * k || Math.hypot(...b.w) > .32 * k || Math.abs(b.dent[2] - b.dt) > .004); idle = go ? 0 : 1; return go; };

    /* ---- the squeak: rubber sticking and slipping, a rough tone that slides ---- */
    function squeak(force, slide) { if (!o.sound || !voice || voice.state !== 'running' || voice.currentTime < (squeak.next || 0)) return; const A = voice, n = A.currentTime, len = .05 + Math.min(.16, Math.abs(slide) * .16), f = (o.material === 'latex' ? 620 : 1500) * (.85 + Math.random() * .4); squeak.next = n + .09; const s = A.createOscillator(), w = A.createOscillator(), wg = A.createGain(), bp = A.createBiquadFilter(), g = A.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f, n); s.frequency.linearRampToValueAtTime(f * (1.15 + Math.random() * .3), n + len); w.frequency.value = 70 + Math.random() * 60; wg.gain.value = f * .14; w.connect(wg).connect(s.frequency); bp.type = 'bandpass'; bp.frequency.value = f * 1.9; bp.Q.value = 3; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(Math.min(.05, .012 + force * .02), n + .012); g.gain.exponentialRampToValueAtTime(1e-4, n + len + .03); s.connect(bp).connect(g).connect(A.destination); s.start(n); w.start(n); s.stop(n + len + .05); w.stop(n + len + .05); }

    /* ---- picture ---- */
    const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return r; };
    function render() {
      if (!shapes.length || gl.isContextLost()) return; const [W, H] = view, D = dist, n = D * .3, f = D + 4, eye = [W * .02, H * .015, D];
      vp = mul(new Float32Array([2 * D / W, 0, 0, 0, 0, 2 * D / H, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]));
      const pos = new Float32Array(MAX * 3), tint = new Float32Array(MAX * 3), R = new Float32Array(MAX * 9); shapes.forEach((b, i) => { pos.set([b.x, b.y, b.z], i * 3); tint.set(b.tint, i * 3); R.set(b.m = rot(b.r), i * 9); }); const wall = LINEAR(o.wall), foil = o.material !== 'latex' ? 1 : 0;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      const use = p => { gl.useProgram(p.p); gl.uniform1i(p.at('tMap'), 0); gl.uniform1i(p.at('uCount'), shapes.length); gl.uniform3fv(p.at('uPos'), pos); gl.uniform3fv(p.at('uTint'), tint); gl.uniformMatrix3fv(p.at('uRot'), false, R); p.U('uWall', ...wall); p.U('uEye', ...eye); p.U('uTime', calm.matches ? 0 : t); p.U('uFoil', foil); p.U('uRes', canvas.width, canvas.height); gl.uniformMatrix4fv(p.at('uVP'), false, vp); return p; };
      let p = use(P.skin); gl.enable(gl.CULL_FACE); [...shapes].sort((a, b) => b.z - a.z).forEach(b => { gl.bindVertexArray(b.vao); gl.uniformMatrix3fv(p.at('uR'), false, b.m); p.U('uAt', b.x, b.y, b.z); p.U('uDent', b.dent[0], b.dent[1], b.dent[2], b.dent[3]); gl.uniform1i(p.at('uMe'), b.k); for (const s of [1, -1]) { gl.cullFace(s > 0 ? gl.BACK : gl.FRONT); p.U('uSide', s); gl.drawElements(gl.TRIANGLES, b.s.index.length, gl.UNSIGNED_INT, 0); } }); gl.disable(gl.CULL_FACE);
      p = use(P.back); p.U('uView', W, H); p.U('uDist', D); gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
      p = use(P.line); p.U('uLamp', -3.1, 3.3, 3.9); p.U('uCord', ...LINEAR(o.cord)); gl.bindVertexArray(ribbon); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
      for (const flat of [1, 0]) { p.U('uFlat', flat); for (const b of shapes) { const [x, y] = b.s.tail, m = b.m, a = [b.x + m[0] * x + m[3] * y, b.y + m[1] * x + m[4] * y, b.z + m[2] * x + m[5] * y], e = [b.hx * .82, low, -.12], sag = clamp((b.hy - b.y) * .5, -.1, .4); p.U('uA', ...a); p.U('uB', ...e); p.U('uC', (a[0] + e[0]) / 2 + (a[0] - e[0]) * .22 + b.r[2] * -.25 + sag * .4, (a[1] + e[1]) / 2, a[2] - .05); p.U('uWide', flat ? .045 : Math.max(.0062, H / canvas.height * .8)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 50); } }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      const x0 = Math.min(...shapes.map(b => b.hx - b.s.w / 2)), x1 = Math.max(...shapes.map(b => b.hx + b.s.w / 2)), y0 = Math.min(...shapes.map(b => b.hy)) - .55, y1 = Math.max(...shapes.map(b => b.hy)) + .55, k = [(x0 / W + .5) * vw, (.5 - y1 / H) * vh, (x1 - x0) / W * vw, (y1 - y0) / H * vh].map(Math.round); if (k.join() !== place) { place = k.join(); Object.assign(btn.style, { left: `${k[0]}px`, top: `${k[1]}px`, width: `${k[2]}px`, height: `${k[3]}px` }); }
    }
    let place = '';

    /* ---- hands ---- */
    const spot = e => { const r = element.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * view[0], (.5 - (e.clientY - r.top) / r.height) * view[1]]; };
    on(element, 'pointermove', e => { const [x, y] = spot(e), n = performance.now(), dt = clamp((n - (hand.t || 0)) / 1000, .008, .1), fresh = n - (hand.t || 0) < 120, dx = x - hand.x, dy = y - hand.y; hand = { x, y, t: n }; if (hold && e.pointerId === hold.id) { hold.x = x; hold.y = y; if (Math.hypot(x - hold.sx, y - hold.sy) > .05) hold.moved = true; hold.b.dt = .02; return; } if (!fresh || e.pointerType === 'touch' || !shapes.length) return;
      const vx = clamp(dx / dt, -9, 9), vy = clamp(dy / dt, -9, 9), q = calm.matches ? .3 : 1; for (const b of shapes) { const [u, v] = local(b, x, y), h = depth(b.s, u, v); if (!h || h[0] < -.05) continue; const g = Math.min(1, dt * 14) * q * .42; b.vx += clamp(vx - b.vx, -4, 4) * g * .5; b.vy += clamp(vy - b.vy, -4, 4) * g * .3; b.vz -= Math.hypot(vx, vy) * g * .05; b.w[2] += clamp(u * vy - v * vx, -1.5, 1.5) * g * 1.5; b.w[1] += u * Math.hypot(vx, vy) * g * .6; b.w[0] -= v * Math.hypot(vx, vy) * g * .4; } wake(); });
    on(btn, 'pointerdown', e => { if (e.button) return; if (o.sound && !voice) { const C = window.AudioContext || window.webkitAudioContext; if (C) voice = new C(); } voice?.resume?.(); const [x, y] = spot(e), b = at(x, y, .09); if (!b) return; hold = { id: e.pointerId, b, x, y, sx: x, sy: y, ox: x - b.x, oy: y - b.y, moved: false }; poke(b, x, y); try { btn.setPointerCapture(e.pointerId); } catch {} wake(); });
    function poke(b, x, y, k = 1) { const [u, v] = local(b, x, y), s = calm.matches ? .25 : 1; b.dent[0] = u; b.dent[1] = v; b.dent[3] = .018; b.dt = .05; b.vz -= 1.5 * k * s; b.w[1] += u * 5 * k * s; b.w[0] -= v * 5 * k * s; }
    const drop = e => { if (!hold || e.pointerId !== hold.id) return; hold.b.dt = 0; hold = null; }; on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    shove = dir => { const s = calm.matches ? .25 : 1, order = [...shapes].sort((a, b) => (a.x - b.x) * dir); order.forEach((b, i) => { b.vx += dir * (2.6 - i * .55) * s; b.vy += (.5 - i * .1) * s; b.w[2] -= dir * .8 * s; b.w[1] += dir * 1.6 * s; }); wake(); };
    on(btn, 'click', e => { if (!e.detail) { shapes.forEach((b, i) => setTimeout(() => { if (dead) return; poke(b, b.x + .1, b.y - .1, .9); setTimeout(() => { b.dt = 0; }, 120); wake(); }, i * 90)); } }); on(btn, 'keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); shove(d); } });

    /* ---- clock ---- */
    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); const go = lively(); if (!go && (calm.matches ? drawn > 3 : !pace.due(now))) { if (calm.matches && pace.calm) { cancelAnimationFrame(raf); raf = 0; } return; } const raw = last ? (now - last) / 1000 : 1 / 60; last = now; drawn = go ? 0 : drawn + 1; if (pace.tick(raw, go)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    let drawn = 0, rose = false; function wake() { const go = up && seen && !document.hidden && !dead && !manual; drawn = 0; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); shapes.forEach(b => { b.x = b.hx; b.y = b.hy - (calm.matches || rose ? 0 : view[1] * .95 + b.k * .35); b.z = b.hz; b.r = [...b.hr]; b.vy = calm.matches || rose ? 0 : 3; }); rose = true; step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    let set = `${o.word}|${o.material}`; renew = () => { const now = `${o.word}|${o.material}`; if (now !== set) { set = now; letters(); } else { shapes.forEach(b => { b.tint = LINEAR(o.colors[b.k % o.colors.length]); }); if (up) render(); wake(); } };
    document.fonts.load('900 60px "Balloon Words"', o.word).then(letters, letters);
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); wake(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(calm, 'change', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.classList.add('flat'); wake(); }); on(canvas, 'webglcontextrestored', () => { setup(); atlas = null; if (shapes.length) { fill(); element.classList.remove('flat'); ready(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); }; api.shapes = () => shapes;
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; worker && worker.terminate(); voice?.close?.(); ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
