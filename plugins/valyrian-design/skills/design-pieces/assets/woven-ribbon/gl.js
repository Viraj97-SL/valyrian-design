/**
 * A very small WebGL2 painter for flat things that bend: textured triangles with a light value per
 * corner, and soft shadows. CSS pixels, origin top left, premultiplied alpha. The same file in each
 * marquee piece that uses it.
 */
const VS = `#version 300 es
in vec2 p; in vec2 t; in float s; uniform vec2 view; out vec2 uv; out float lit; out vec2 px;
void main(){ uv = t; lit = s; px = p; gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0.0, 1.0); }`;
export const HEAD = `#version 300 es
precision highp float; in vec2 uv; in float lit; in vec2 px; out vec4 o;
float box(vec2 q, vec2 half_, float r){ vec2 d = abs(q) - half_ + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
export const SHADERS = {
  image: HEAD + `uniform sampler2D tex; uniform float alpha; uniform vec3 warm;
void main(){ vec4 c = texture(tex, uv); c.rgb *= mix(vec3(1.0), warm, 0.6) * lit; o = c * alpha; }`,
  // uv is in pixels from the middle of the thing that throws the shadow, so it bends with it
  shadow: HEAD + `uniform vec2 half_; uniform float radius, blur; uniform vec4 ink;
void main(){ float a = 1.0 - smoothstep(-blur, blur, box(uv, half_, radius)); o = vec4(ink.rgb, 1.0) * ink.a * a * (0.98 + 0.04 * hash(px)); }`,
};

export function painter(canvas) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) return null;
  const programs = new Map(), textures = new Set(), buffer = gl.createBuffer();
  let view = [1, 1];
  function program(fs) {
    if (programs.has(fs)) return programs.get(fs);
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ['p', 't', 's'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    const loc = new Map(), made = { p, at: n => { if (!loc.has(n)) loc.set(n, gl.getUniformLocation(p, n)); return loc.get(n); } };
    programs.set(fs, made); return made;
  }
  return {
    gl,
    resize(w, h, dpr) {
      view = [w, h];
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
    },
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); },
    texture(source, { repeat = false } = {}) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      textures.add(t); return t;
    },
    free(t) { if (t) { gl.deleteTexture(t); textures.delete(t); } },
    /** `data`: x, y, u, v, light for every corner, three corners to a triangle. */
    draw(fs, data, uniforms = {}) {
      const { p, at } = program(fs); gl.useProgram(p);
      gl.uniform2f(at('view'), view[0], view[1]);
      for (const [name, v] of Object.entries(uniforms)) {
        if (name === 'tex') { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at(name), 0); }
        else if (typeof v === 'number') gl.uniform1f(at(name), v);
        else gl[`uniform${v.length}fv`](at(name), v);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STREAM_DRAW);
      for (const [i, n, off] of [[0, 2, 0], [1, 2, 8], [2, 1, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 20, off); }
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 5);
    },
    destroy() { textures.forEach(t => gl.deleteTexture(t)); programs.forEach(({ p }) => gl.deleteProgram(p)); gl.deleteBuffer(buffer); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** A sheet of rows: `at(u, v)` gives [x, y, light]; `uv(u, v)` gives the texture (or local) coordinates. */
export function sheet(at, nx = 1, ny = 1, uv = (u, v) => [u, v]) {
  const P = [], out = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, [x, y, l = 1] = at(u, v), [s, t] = uv(u, v); P.push([x, y, s, t, l]);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    for (const k of [a, b, c, b, d, c]) out.push(...P[k]);
  }
  return out;
}

export const load = url => new Promise((done, fail) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = () => fail(new Error(`could not load ${url}`)); i.src = url; });
