/**
 * lantern: a theme switch you light by pulling its ring.
 *
 * Two tricks. The light on the wall is traced, not painted: for every point of plaster we follow the
 * ray back to the flame through the lantern's own moving frame and ask what it meets, a post, a guard
 * ring, the lid or one of the holes pierced in it. So shadows swing, stretch and soften correctly.
 * And the pull is a real chain of beads (Verlet) on a sprung switch: drag it, and past the click it
 * tugs the lantern, which swings on a pendulum with a second, looser hinge at the hook.
 *
 * mount(element, options) -> { toggle(), set(on), checked, destroy() }
 * Event: "lantern:change" with detail = true (lit) or false.
 */
import * as THREE from '../_shared/three.module.min.js';

const DEFAULTS = { label: 'Light theme', checked: false, onChange: null, manual: false };
const WALL = -1.3, HOOK = 5.6, FLAME = -0.30;   // wall depth, height of the hook, height of the flame in the lantern
const BEADS = 11, GAP = 0.066, THROW = 0.15;    // pull chain; how far the switch travels before it clicks

const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return s;}`;

// What the flame sees when it looks in direction d (lantern space). 1 = open glass, 0 = brass.
const CAGE = `
  uniform float lit,flick,time;uniform vec3 glowAt;uniform mat4 intoLantern;
  float cage(vec3 d){
    float flat_=max(length(d.xz),1e-4),t=.56/flat_;float y=${FLAME.toFixed(2)}+d.y*t,a=atan(d.z,d.x);
    float s=abs(mod(a+.5236,1.0472)-.5236)*.56;                                             // six posts
    float v=smoothstep(.012,.062,s-.022*exp(-pow((y+.05)/.05,2.)));
    v*=smoothstep(.0,.055,abs(y-.27)-.004)*smoothstep(.0,.055,abs(y+.37)-.004);             // two guard rings
    v*=smoothstep(.66,.46,y)*smoothstep(-.80,-.60,y);                                       // lid and tray
    v*=.86+.14*sin(a*23.+3.*sin(a*5.))*sin(y*9.+a*4.);                                      // old glass is never even
    float k=d.y/flat_,rows=(k-1.55)/.52;float r=floor(rows);                                 // light through the pierced lid
    vec2 h=vec2(fract((a/6.28318)*16.+.5*r)-.5,fract(rows)-.5);
    float dots=smoothstep(.36,.12,length(h*vec2(1.,1.1)))*step(0.,rows)*step(rows,2.)*.55;
    return max(v,dots);
  }`;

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

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

  /* ---- the real control ---- */
  const button = document.createElement('button'); button.type = 'button'; button.className = 'lantern-switch';
  button.setAttribute('role', 'switch'); button.setAttribute('aria-label', o.label);
  Object.assign(button.style, { position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', border: 0, padding: 0, background: 'none', cursor: 'grab', touchAction: 'none', outline: 'none', WebkitTapHighlightColor: 'transparent' });
  element.append(button);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let on = !!o.checked, dead = false, gfx = null, U = null, focus = 0, focusTo = 0, hover = 0, hoverTo = 0;
  const show = () => { button.setAttribute('aria-checked', String(on)); element.dataset.state = on ? 'on' : 'off'; };

  let film = darkroom(element, { fov: 24, film: 'aces', bloom: 0.36, threshold: 1.5, vignette: 0.62, manual: o.manual, update,
    busy: () => drag || auto > 0 || since < 1.6 || Math.hypot(swing.x.v, swing.x.x * 2.5) + Math.hypot(swing.z.v, swing.z.x * 2.5) > 0.12 || Math.hypot(body.x.v, body.x.x * 5.8) > 0.08 || Math.abs(hoverTo - hover) + Math.abs(focusTo - focus) > 0.02,
    lost() { film.destroy(); film = gfx = null; start = drag = null; paint = fallback(element, button); paint(on); }, // the photograph takes over, and still works
    resize(camera, w, h) {
      const d = Math.max(12.1, 6.9 / Math.min(1.2, w / h)); camera.position.set(0, -0.55, d); camera.lookAt(0, -0.03, 0);
      const px = h / (2 * Math.tan((camera.fov * Math.PI) / 360) * d); button.style.width = `${1.9 * px}px`; button.style.height = `${4.2 * px}px`; button.style.top = `${h / 2 - 1.95 * px}px`;
    } });
  let paint = film ? null : fallback(element, button); show(); paint?.(on);
  if (film) film.grade.exposure.value = 1.25;

  /* ---- motion ---- */
  const swing = { x: new Spring(0, 6.4, 0.34), z: new Spring(0, 6.4, 0.42) };     // the long pendulum
  const body = { x: new Spring(0, 34, 1.5), z: new Spring(0, 34, 1.5) };           // the lantern on its hook
  const bob = new Spring(0, 420, 12), knob = new Spring(0, 520, 20), twist = new Spring(0, 5, 0.6);
  const flame = new Spring(on ? 1 : 0, 30, 5.5), lean = new Spring(0, 60, 7);
  let ember = 0, smoke = 0, glow = on ? 1 : 0, wick = on ? 1 : 0, since = 9, drag = null, armed = true, auto = 0, side = 1;
  const rope = Array.from({ length: BEADS }, (_, i) => ({ p: new THREE.Vector3(0, -1 - i * GAP, 0), q: new THREE.Vector3(0, -1 - i * GAP, 0) }));

  function flip(next = !on) {
    if (next === on) return; on = next; since = 0; show(); paint?.(on);
    if (on) { flame.set(0.02); flame.v = 0; } else { ember = 1; smoke = calm.matches ? 0 : 1; }
    element.dispatchEvent(new CustomEvent('lantern:change', { bubbles: true, detail: on })); o.onChange?.(on);
  }
  /** The weight of the hand reaches the lantern. */
  function tug(dx = 0) {
    if (calm.matches) return; side = dx ? Math.sign(dx) : -side; bob.v -= 1.3; swing.x.v += 0.10 * side + dx * 0.12; swing.z.v += 0.055; body.x.v -= 0.75 * side; body.z.v += 0.5; twist.v += 0.55 * side;
  }

  const ready = Promise.resolve().then(() => film && !dead && build());

  function build() {
    const { renderer, scene } = film, v = (value) => ({ value });
    const env = softboxes(renderer, [
      { at: [-7.5, 4.5, 6], size: [5, 7], color: [0.55, 0.74, 1], power: 2.5, soft: 0.06, bars: 2 },   // the moonlit window, front left
      { at: [8.5, 1, 1], size: [1.2, 9], color: [0.5, 0.68, 1], power: 1.7, soft: 0.3 },                // a thin cold edge, right
      { at: [1.5, 8, 3], size: [5, 3], color: [0.8, 0.88, 1], power: 0.8, soft: 0.5 },
      { at: [4, -5, 7], size: [5, 3], color: [1, 0.7, 0.45], power: 0.35, soft: 0.5 },
    ], [0.018, 0.022, 0.030]);
    scene.environment = env.texture; scene.background = new THREE.Color(0, 0, 0);
    U = { lit: v(0), flick: v(1), time: v(0), glowAt: v(new THREE.Vector3()), intoLantern: v(new THREE.Matrix4()), moon: v(new THREE.Vector3(-0.50, 0.42, 0.76).normalize()), focus: v(0), ringAt: v(new THREE.Vector3()), size: v(0), lean: v(0), ember: v(0), smoke: v(0), age: v(0), wick: v(0) };

    /* the wall: limewashed plaster */
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.92, specularIntensity: 0.35 }), {
      world: true, uniforms: 'uniform vec3 moon,ringAt;uniform float focus;',
      head: `float PH(vec2 p){float trowel=fbm(vec2(p.x*.9+fbm(p*.7)*1.3,p.y*1.5));return trowel*.075+fbm(p*4.3)*.030+vn(p*27.)*.0035+vn(p*63.)*.0022-.012*smoothstep(.012,.0,abs(fbm(p*.55+11.)-.47))*smoothstep(.45,.6,vn(p*.8+3.));}
        float slab(float a,float b,float x,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}`,
      color: `vec2 q=P.xy;float e=.010;float a0=PH(q);vec2 g=vec2(PH(q+vec2(e,0.))-a0,PH(q+vec2(0.,e))-a0)/e;N=normalize(vec3(-g*.85,1.));
        float wash=fbm(q*vec2(.8,.55)+fbm(q*1.6));diffuseColor.rgb=mix(vec3(.17,.215,.225),vec3(.33,.375,.365),smoothstep(.25,.75,wash));diffuseColor.rgb*=.86+.28*fbm(q*7.);
        // keyboard focus: a chalk circle drawn on the plaster
        float cr=length(q-vec2(.0,-.08));float chalk=focus*smoothstep(.030,.012,abs(cr-2.02+.02*vn(q*3.)))*smoothstep(.25,.5,vn(q*41.)*.6+vn(q*90.)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.92,.86),chalk);`,
      light: `reflectedLight.indirectDiffuse*=.55;
        // moonlight through a window: panes on the wall, and the lantern's own shadow in them
        vec2 w=P.xy+moon.xy/moon.z*3.2;vec2 c=(w-vec2(-2.15,1.72))*mat2(.995,-.10,.10,.995);
        float pane=slab(-1.55,1.75,c.x,.07)*slab(-2.3,2.5,c.y,.07);pane*=smoothstep(.035,.12,abs(c.x-.1))*smoothstep(.035,.11,abs(abs(c.y-.1)-.82));
        vec3 m3=(intoLantern*vec4(P+moon*(-P.z/moon.z),1.)).xyz;vec2 m=m3.xy;float s=.045;
        float body=max(slab(-.58,.58,m.x,s)*slab(-.98,.74,m.y,s),slab(-.62+.62*clamp((m.y-.7)/.7,0.,.72),.62-.62*clamp((m.y-.7)/.7,0.,.72),m.x,s)*slab(.68,1.42,m.y,s));
        float open_=slab(-.50,.50,m.x,s)*slab(-.66,.52,m.y,s)*smoothstep(.0,.06,abs(abs(m.x)-.27)-.02);body*=1.-.72*open_;
        body=max(body,.8*slab(-.05,.05,m.x,.03)*step(1.4,m.y));
        float md=max(dot(N,moon),0.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.42,.66,1.)*(.20+1.05*pane*(1.-.9*body))*md*.62*mix(1.,.30,clamp(lit,0.,1.));
        // lamplight, traced back through the cage
        vec3 L=glowAt-P;float d2=dot(L,L);vec3 l=L/sqrt(d2);float nl=max(dot(N,l),0.);vec3 dl=(intoLantern*vec4(P,1.)).xyz-vec3(0.,${FLAME.toFixed(2)},0.);
        float open2=cage(dl);vec3 warm=vec3(1.,.50,.165)*lit*flick;
        reflectedLight.directDiffuse+=diffuseColor.rgb*warm*(nl*open2*13./(d2+1.5)+.36*exp(-d2*.035));
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.42,.13)*lit*flick*.22*exp(-length(P.xy-glowAt.xy)*1.0);`,
    }));
    wall.position.z = WALL; scene.add(wall);

    /* brass */
    const brass = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.3 }), {
      head: 'float gHole;',
      color: `float a=atan(P.z,P.x);float tarn=fbm(vec2(a*2.2,P.y*3.1)+3.)*.65+fbm(P.xy*9.+P.z*5.)*.35;float turn=vn(vec2(P.y*150.,a*1.5));
        float grime=smoothstep(.46,.72,tarn);diffuseColor.rgb=mix(vec3(.74,.47,.19),vec3(.20,.105,.045),grime);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.20,.16),smoothstep(.70,.80,tarn)*.5);
        gHole=0.;if(P.y>.735&&P.y<1.02&&length(P.xz)>.2){float row=floor((P.y-.735)/.1425);vec2 h=vec2(fract(a/6.28318*16.+.5*row)-.5,fract((P.y-.735)/.1425)-.5);float rr=length(h*vec2(length(P.xz)*6.28318/16.,.1425)*vec2(1.,1.));gHole=smoothstep(.036,.030,rr);}
        diffuseColor.rgb*=1.-gHole;`,
      rough: 'roughnessFactor=mix(.20,.58,grime)+.10*turn;',
      light: `reflectedLight.indirectSpecular*=1.-gHole;reflectedLight.directSpecular*=1.-gHole;totalEmissiveRadiance+=vec3(3.2,1.25,.32)*gHole*lit*flick;
        // warm light coming back off the wall rims the metal
        vec3 V=normalize(cameraPosition-W);float edge=pow(1.-clamp(dot(normalize(cross(dFdx(W),dFdy(W))),V),0.,1.),2.);reflectedLight.directSpecular+=diffuseColor.rgb*vec3(1.,.52,.18)*lit*flick*edge*.9*(1.-gHole);`,
    });
    const turned = (pts, seg = 96) => { // straight turnings, every corner eased
      const out = []; pts.forEach(([r, y], i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return void out.push(new THREE.Vector2(r, y)); for (const q of [a, b]) { const l = Math.hypot(q[0] - r, q[1] - y) || 1, t = Math.min(0.014, l * 0.4) / l; out.push(new THREE.Vector2(r + (q[0] - r) * t, y + (q[1] - y) * t)); } });
      return new THREE.Mesh(new THREE.LatheGeometry(out, seg), brass); };
    const pivot = new THREE.Group(), lantern = new THREE.Group(); pivot.position.y = HOOK; scene.add(pivot); pivot.add(lantern); lantern.position.y = -HOOK;
    const holder = new THREE.Group(); holder.position.y = 1.95; lantern.add(holder); const core = new THREE.Group(); core.position.y = -1.95; holder.add(core); // core hangs from the hook
    core.add(turned([[0, -1.0], [0.10, -1.0], [0.14, -0.96], [0.40, -0.93], [0.60, -0.90], [0.63, -0.86], [0.63, -0.80], [0.58, -0.775], [0.60, -0.74], [0.60, -0.715], [0.40, -0.70], [0.0, -0.70]]));
    core.add(turned([[0.42, 0.56], [0.60, 0.565], [0.635, 0.59], [0.635, 0.64], [0.60, 0.665], [0.61, 0.70], [0.585, 0.725]]));
    const dome = new THREE.CatmullRomCurve3([[0.585, 0.725], [0.572, 0.80], [0.515, 0.90], [0.41, 0.99], [0.29, 1.06], [0.215, 1.13], [0.20, 1.18]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    core.add(new THREE.Mesh(new THREE.LatheGeometry(dome.getPoints(60).map((p) => new THREE.Vector2(p.x, p.y)), 128), brass));
    core.add(turned([[0.20, 1.17], [0.235, 1.18], [0.235, 1.205], [0.20, 1.215], [0.20, 1.31], [0.34, 1.325], [0.35, 1.345], [0.30, 1.39], [0.17, 1.46], [0.07, 1.50], [0.06, 1.55], [0.085, 1.575], [0.085, 1.60], [0.04, 1.62], [0, 1.62]]));
    const put = (g, x, y, z, rx = 0, ry = 0, sy = 1) => { const m = new THREE.Mesh(g, brass); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.scale.y = sy; core.add(m); return m; };
    for (const y of [0.27, -0.37]) put(new THREE.TorusGeometry(0.565, 0.017, 12, 128), 0, y, 0, Math.PI / 2);
    const rod = new THREE.LatheGeometry([[0.034, -0.72], [0.036, -0.68], [0.020, -0.65], [0.018, -0.14], [0.030, -0.11], [0.040, -0.05], [0.030, 0.01], [0.018, 0.04], [0.018, 0.50], [0.034, 0.53], [0.034, 0.57]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(rod, Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56); const f = put(new THREE.SphereGeometry(0.05, 20, 14), Math.cos(a) * 0.5, -0.955, Math.sin(a) * 0.5); f.scale.set(1, 0.85, 1); }
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0145, 10, 8), brass, 72), M = new THREE.Matrix4(); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; beads.setMatrixAt(i, M.makeTranslation(Math.cos(a) * 0.628, -0.83, Math.sin(a) * 0.628)); } core.add(beads);
    core.add(turned([[0.24, -0.70], [0.24, -0.655], [0.17, -0.63], [0.155, -0.57], [0.10, -0.545], [0.055, -0.53], [0.05, -0.47], [0.02, -0.465]], 64)); // burner
    put(new THREE.TorusGeometry(0.115, 0.024, 16, 48), 0, 1.72, 0, 0, 0.5);
    /* chain up to the hook */
    const link = new THREE.TorusGeometry(0.072, 0.0205, 12, 32), chain = new THREE.InstancedMesh(link, brass, 24), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1.5, 1);
    for (let i = 0; i < 24; i++) { Q.setFromEuler(new THREE.Euler(0, i % 2 ? 0.35 : 0.35 + Math.PI / 2, 0)); chain.setMatrixAt(i, M.compose(new THREE.Vector3(0, 1.915 + i * 0.163, 0), Q, S)); } lantern.add(chain); chain.frustumCulled = false;

    /* wick and flame */
    const wickMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float ember,wick,time;void main(){float t=smoothstep(-.05,.05,p.y);gl_FragColor=vec4(vec3(.012)+vec3(2.6,.42,.05)*ember*t*(.75+.25*sin(time*5.+p.x*90.))+vec3(2.,.7,.1)*wick*t,1.);}' });
    const wickMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.10, 12), wickMat); wickMesh.position.y = -0.425; core.add(wickMesh);
    const board = (w, h, fragment, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float size,lean,time,flick,smoke,age,lit;${NOISE}\nvoid main(){${fragment}}` })); m.renderOrder = order; return m; };
    const fire = board(0.62, 1.0, `
      vec2 p=vec2((u.x-.5)*.62,u.y);float s=max(size,.001);float H=.16+.62*s;float y=(p.y-.04)/H;
      p.x-=lean*max(y,0.)*max(y,0.)*.30;p.x+=(vn(vec2(time*1.7,y*2.2-time*2.6))-.5)*.085*smoothstep(.15,1.,y);
      float yy=clamp(y,0.,1.);float w=(.018+.098*s)*pow(yy,.42)*pow(1.-yy,.62)*1.75+.0004;float d=abs(p.x)/w;
      float in_=smoothstep(1.12,.55,d)*step(0.,y)*step(y,1.);float hot=smoothstep(.95,.0,d)*smoothstep(1.,.5,yy)*smoothstep(.0,.26,yy);
      vec3 c=vec3(1.7,.46,.05)*in_+vec3(3.4,2.0,.72)*hot;c*=mix(.35,1.,smoothstep(.02,.32,yy));
      c+=vec3(.06,.22,1.1)*in_*smoothstep(.34,.0,yy)*1.1;                        // blue where it leaves the wick
      float halo=exp(-length((vec2(p.x,p.y-.04-H*.42))*vec2(1.,.62))*9.);c+=vec3(1.,.36,.07)*halo*.30*s;
      gl_FragColor=vec4(c*flick*smoothstep(.0,.06,size)*smoothstep(1.,.86,u.y)*smoothstep(0.,.12,min(u.x,1.-u.x)),0.);`, 2);
    fire.position.y = -0.42; core.add(fire);

    /* old blown glass: only what it reflects, plus the soot and dust that catch the light */
    const glassShape = new THREE.LatheGeometry(new THREE.CatmullRomCurve3([[0.40, -0.695], [0.445, -0.6], [0.475, -0.2], [0.465, 0.2], [0.42, 0.5], [0.41, 0.57]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(40).map((p) => new THREE.Vector2(p.x, p.y)), 96);
    [THREE.BackSide, THREE.FrontSide].forEach((side, i) => {
      const glass = patch(new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.035, ior: 1.5, side, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), {
        head: 'float gSoot;',
        color: 'float a=atan(P.z,P.x);gSoot=smoothstep(.0,.62,P.y)*(.45+.55*fbm(vec2(a*3.,P.y*2.)))+.35*smoothstep(-.52,-.70,P.y)+.12*fbm(P.xy*6.);vec3 bend=vec3(vn(vec2(a*5.,P.y*2.6))-.5,vn(vec2(a*4.,P.y*3.4+7.))-.5,0.)*.16;',
        normal: 'normal=normalize(normal+bend);',
        light: 'totalEmissiveRadiance+=vec3(1.,.42,.12)*lit*flick*(gSoot*.12+.018);',
        alpha: 'gl_FragColor=vec4(outgoingLight,gSoot*.34);',
      });
      const m = new THREE.Mesh(glassShape, glass); m.renderOrder = i ? 4 : 1; core.add(m);
    });

    /* smoke: from the wick, up the glass, out of the chimney */
    const fume = board(1.5, 4.2, `
      float y=u.y*4.2,x=(u.x-.5)*1.5;float rise=age*1.7;float up=smoothstep(rise,rise-.8,y);
      float sway=(fbm(vec2(y*.9-time*.55,time*.10))-.5)*1.3*smoothstep(1.3,3.2,y)+(vn(vec2(y*2.4-time*1.1,3.))-.5)*.10*smoothstep(.1,1.,y);
      float w=.018+.030*y+.05*smoothstep(1.6,4.,y);float d=(x-sway)/w;float strand=exp(-d*d)*.55;
      float d2=(x-sway*1.35-.05*sin(y*3.-time*1.3)*smoothstep(.6,2.,y))/(w*.45);strand+=exp(-d2*d2)*.7;strand*=.55+.7*fbm(vec2(x*5.,y*1.6-time*.8));
      float inside=smoothstep(1.02,.98,y)+smoothstep(1.84,1.92,y);                      // hidden by the lid
      float k=strand*mix(1.,.8,smoothstep(1.6,2.2,y))*up*smoothstep(4.2,2.4,y)*smoke*inside*smoothstep(.0,.05,y);gl_FragColor=vec4(vec3(.30,.37,.46)*k,k*.5);`, 3);
    fume.position.set(0, -0.38, 0); core.add(fume);

    /* the pull */
    const pull = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 16, 12), brass, BEADS); pull.frustumCulled = false; scene.add(pull);
    const ring = new THREE.Group(); const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.021, 18, 64), brass); hoop.position.y = -0.155; const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.03], [0.022, 0.026], [0.036, 0], [0.036, -0.022], [0.024, -0.04], [0, -0.045]].map(([x, y]) => new THREE.Vector2(x, y)), 24), brass); ring.add(hoop, cup); scene.add(ring);

    const moon = new THREE.DirectionalLight(new THREE.Color(0.55, 0.74, 1), 1.5); moon.position.copy(U.moon.value).multiplyScalar(10); scene.add(moon);
    const lamp = new THREE.PointLight(new THREE.Color(1, 0.5, 0.16), 0, 0, 2); scene.add(lamp); const bounce = new THREE.PointLight(new THREE.Color(1, 0.5, 0.2), 0, 0, 2); scene.add(bounce);
    gfx = { env, pivot, holder, core, fire, fume, pull, ring, lamp, bounce, M: new THREE.Matrix4() };
    film.size(); film.wake();
  }

  function patch(material, { head = '', color = '', normal = '', rough = '', light = '', alpha = '', uniforms = '', world = false }) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvP=position;vec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw4=instanceMatrix*w4;\n#endif\nvW=(modelMatrix*w4).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vW;${uniforms}${NOISE}${CAGE}${head}`)
        .replace('#include <color_fragment>', `vec3 P=${world ? 'vW' : 'vP'},W=vW,N=vec3(0.);${color}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`)
        .replace('#include <normal_fragment_maps>', `${world ? 'normal=normalize((viewMatrix*vec4(N,0.)).xyz);' : ''}${normal}`)
        // the wall does its own lighting; everything else keeps three's
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${world ? 'reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);' : ''}${light}`);
      if (alpha) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', alpha);
    };
    material.customProgramCacheKey = () => color + alpha; return material;
  }

  const anchor = new THREE.Vector3(), tmp = new THREE.Vector3(), aim = new THREE.Vector3();
  function update(dt, time) {
    if (!gfx) return; const quiet = calm.matches, k = (r) => 1 - Math.exp(-dt * r); since += dt;
    // a click or key press pulls the ring by itself
    if (auto > 0) { auto -= dt; knob.to = 0.19; if (knob.x > THROW && armed) { armed = false; flip(); tug(); } if (auto <= 0) knob.to = 0; } else if (!drag) knob.to = 0;
    knob.k = knob.to < knob.x ? 130 : 520; knob.c = knob.to < knob.x ? 17 : 26; // quick on the way down, damped on the way back
    if (quiet && auto > 0 && armed) { armed = false; flip(); }
    // drag: chain length first, then the sprung switch
    if (drag) { const reach = tmp.copy(drag).sub(anchor).length(), full = (BEADS - 1) * GAP + 0.18; knob.to = Math.min(0.24, Math.max(0, reach - full)); if (knob.x > THROW && armed) { armed = false; flip(); tug((drag.x - anchor.x) * 1.4); } if (!quiet) { body.x.v += (drag.x - anchor.x) * dt * 2.2 * (reach > full ? 1 : 0); } }
    if (knob.x < 0.05) armed = true;
    const idle = quiet ? 0 : 1; // a breath of air through the room
    swing.x.to = idle * (Math.sin(time * 0.61) + Math.sin(time * 0.37 + 1)) * 0.0016; swing.z.to = idle * Math.sin(time * 0.47) * 0.001; hover += (hoverTo - hover) * k(6);
    [swing.x, swing.z, bob, knob, twist].forEach((s) => s.step(dt)); body.x.to = -swing.x.v * 0.16; body.z.to = -swing.z.v * 0.16; body.x.step(dt); body.z.step(dt);
    const { pivot, holder, core, fire, fume, pull, ring, lamp, bounce } = gfx;
    pivot.rotation.set(swing.z.x, 0, swing.x.x); holder.rotation.set(body.z.x, 0.26 + twist.x * 0.5, body.x.x, 'ZXY'); pivot.position.y = HOOK + bob.x * 0.9 - knob.x * 0.10; pivot.updateMatrixWorld(true);

    /* flame: a bead that catches, dips, then stands up */
    flame.to = on ? (since < 0.22 ? 0.16 : since < 0.42 ? 0.10 : 1) : 0; if (!on) flame.k = 130; else flame.k = 26; if (quiet) flame.set(on ? 1 : 0); flame.step(dt); const f = Math.max(0, flame.x);
    lean.to = -(swing.x.v * 5 + body.x.v * 0.8); lean.step(dt);
    const flick = quiet ? 1 : 1 + 0.05 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + 0.045 * Math.sin(time * 17.7 + 2 * Math.sin(time * 3.1)) - 0.10 * Math.min(1, Math.abs(lean.x));
    glow += (Math.min(1.15, f) - glow) * k(quiet ? 5 : 14); wick += ((on ? 1 : 0) - wick) * k(on ? 12 : 5); ember += (0 - ember) * k(on ? 6 : 0.42); smoke += (0 - smoke) * k(on ? 4 : since > 2.2 ? 0.55 : 0); focus += (focusTo - focus) * k(10);
    tmp.set(lean.x * 0.03, FLAME + 0.08 * f, 0); core.localToWorld(tmp);
    Object.entries({ lit: glow, flick, time: quiet ? 0 : time, focus, size: f, lean: quiet ? 0 : lean.x, ember, smoke, age: since, wick }).forEach(([n, x]) => { U[n].value = x; });
    U.glowAt.value.copy(tmp); U.intoLantern.value.copy(core.matrixWorld).invert(); lamp.position.copy(tmp); lamp.intensity = 4.2 * glow * flick; bounce.position.set(tmp.x * 0.5, 0.2, WALL + 0.25); bounce.intensity = 2.4 * glow * flick;
    fire.rotation.y = fume.rotation.y = -holder.rotation.y;

    /* beads: Verlet, fixed at the switch under the tray; the ring is the heavy last one */
    core.localToWorld(anchor.set(0, -1.0, 0)); const drop = knob.x, steps = Math.max(1, Math.round(dt * 240)), h = dt / steps || 0;
    for (let n = 0; n < steps && dt > 0; n++) {
      for (let i = 1; i < BEADS; i++) { const b = rope[i], vx = (b.p.x - b.q.x) * 0.988, vy = (b.p.y - b.q.y) * 0.988, vz = (b.p.z - b.q.z) * 0.988; b.q.copy(b.p); b.p.x += vx; b.p.y += vy - 26 * h * h; b.p.z += vz; }
      if (drag && !quiet) { const end = rope[BEADS - 1]; aim.copy(drag); aim.y += 0.155; end.p.lerp(aim, 1 - Math.exp(-h * 40)); }
      for (let it = 0; it < 10; it++) { rope[0].p.set(anchor.x, anchor.y - drop, anchor.z); for (let i = 1; i < BEADS; i++) { const a = rope[i - 1].p, b = rope[i].p; tmp.copy(b).sub(a); const l = tmp.length() || 1e-6, e = (l - GAP) / l, wa = i === 1 ? 0 : i === BEADS - 1 ? 0.85 : 0.5; a.addScaledVector(tmp, e * wa); b.addScaledVector(tmp, -e * (1 - wa)); } }
    }
    if (quiet) rope.forEach((b, i) => { b.p.set(anchor.x, anchor.y - drop - i * GAP, anchor.z); b.q.copy(b.p); });
    rope.forEach((b, i) => pull.setMatrixAt(i, gfx.M.makeTranslation(b.p.x, b.p.y, b.p.z))); pull.instanceMatrix.needsUpdate = true;
    const last = rope[BEADS - 1].p, prev = rope[BEADS - 3].p; ring.position.copy(last); ring.rotation.set(0, 0.35 + twist.x + Math.sin(time * 0.5) * 0.12 * idle, Math.atan2(last.x - prev.x, prev.y - last.y)); ring.scale.setScalar(1 + 0.06 * hover); U.ringAt.value.copy(last);
  }

  /* ---- input ---- */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const at = (e) => { const r = element.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), film.camera); return ray.ray.intersectPlane(plane, new THREE.Vector3()); };
  const pull = () => { if (!gfx) return flip(); if (auto > 0) return; armed = true; auto = 0.16; if (!o.manual) { const was = on; setTimeout(() => { if (!dead && on === was && armed) { armed = false; flip(); } }, 420); } }; // the state changes even if no frame is drawn
  let start = null, moved = false, skip = false; const hear = (n, f) => button.addEventListener(n, f);
  hear('pointerdown', (e) => { if (e.button || !gfx) return; const p = at(e); skip = false; moved = false; if (p && p.distanceTo(tmp.copy(rope[BEADS - 1].p).add(aim.set(0, -0.15, 0))) < 0.42) { start = { p, end: rope[BEADS - 1].p.clone().add(new THREE.Vector3(0, -0.155, 0)), was: on }; drag = start.end.clone(); button.style.cursor = 'grabbing'; try { button.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } } });
  hear('pointermove', (e) => { if (!start) return; const p = at(e); if (!p) return; if (p.distanceTo(start.p) > 0.05) moved = true; drag.copy(start.end).add(p).sub(start.p); drag.z = 0; const reach = (BEADS - 1) * GAP + 0.42; tmp.copy(drag).sub(anchor); if (tmp.length() > reach) drag.copy(anchor).add(tmp.setLength(reach)); });
  const drop = () => { if (!start) return; skip = moved; start = null; drag = null; button.style.cursor = 'grab'; }; // a real drag has already spoken; a still press falls through to click
  hear('pointerup', drop); hear('pointercancel', drop); hear('lostpointercapture', drop);
  hear('click', () => { if (skip) { skip = false; return; } pull(); });
  hear('pointerenter', () => { hoverTo = 1; }); hear('pointerleave', () => { hoverTo = 0; });
  hear('focus', () => { focusTo = button.matches(':focus-visible') ? 1 : 0; }); hear('blur', () => { focusTo = 0; });

  return { ready, button, toggle: pull, set(next) { if (next !== on) pull(); }, get checked() { return on; }, tick: (dt) => film?.tick(dt), advance: (s) => film?.advance(s),
    hold(x, y) { drag = x == null ? null : new THREE.Vector3(x, y, 0); }, // for capture: put a hand on the ring
    destroy() { dead = true; button.remove(); gfx?.env.dispose(); film?.destroy(); } };
}

/** No WebGL: a photograph of the lit lantern, dimmed when off. */
function fallback(element, button) {
  const img = new Image(); img.src = new URL('./still.webp', import.meta.url); img.alt = '';
  Object.assign(img.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transition: 'filter .5s' }); element.prepend(img);
  Object.assign(button.style, { width: 'min(46%, 380px)', height: '84%', top: '8%', cursor: 'pointer' });
  button.addEventListener('focus', () => { button.style.outline = '3px solid #f3e9d2'; }); button.addEventListener('blur', () => { button.style.outline = 'none'; });
  return (on) => { img.style.filter = on ? 'none' : 'brightness(.32) saturate(.45) hue-rotate(150deg)'; };
}

/* ------------------------------------------------------------------ *
 *  The dark room: renderer, softbox environment, film-like finish.
 * ------------------------------------------------------------------ */

/** Turns a list of light cards into a reflection map. Reflections make the material. */
function softboxes(renderer, cards, base = [0.012, 0.012, 0.014], size = 512) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { b: { value: new THREE.Vector3(...base) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 b;varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(b*(1.+.9*y),1.);}',
  })));
  for (const { at, size: [w, h], color = [1, 1, 1], power = 1, soft = 0.12, look = [0, 0, 0], bars = 0 } of cards) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { c: { value: new THREE.Vector3(...color).multiplyScalar(power) }, a: { value: new THREE.Vector3(w, h, soft) }, bars: { value: bars } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // brighter in the middle and feathered at the rim, like cloth in front of a lamp
      fragmentShader: `uniform vec3 c,a;uniform float bars;varying vec2 u;void main(){vec2 p=(.5-abs(u-.5))*a.xy;float s=a.z*min(a.x,a.y);
        float e=smoothstep(0.,s,p.x)*smoothstep(0.,s,p.y);float g=.55+.75*exp(-dot(u-.5,u-.5)*5.);
        if(bars>0.)e*=smoothstep(.0,.035,abs(fract(u.x*bars)-.5)-.03)*smoothstep(.0,.035,abs(fract(u.y*bars)-.5)-.03);gl_FragColor=vec4(c*g*e,1.);}`,
    }));
    m.position.set(...at); m.lookAt(...look); s.add(m);
  }
  const g = new THREE.PMREMGenerator(renderer);
  const rt = g.fromScene(s, 0, 0.1, 100, { size });
  g.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt;
}

const FILM = {
  // ACES (Hill fit): rich, saturated warm colours. AgX: fire goes to white gracefully.
  aces: `vec3 film(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;
    c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
    return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}`,
  agx: `vec3 film(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
    c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;
    c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
    float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=l+(c-l)*1.28;
    c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
    return pow(clamp(c,0.,1.),vec3(2.2));}`,
};

function darkroom(host, { fov = 28, film = 'aces', bloom = 0.35, threshold = 1.1, vignette = 0.55, manual = false, busy = () => true, lost,
  warp = '', warpHead = '', warpUniforms = {}, update, before, resize }) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = true;
  host.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 80);

  const T = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...T, samples: 4 });
  const chain = Array.from({ length: 5 }, () => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: false })));
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const pass = (uniforms, body, head = '') => {
    const material = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;${head}\nvoid main(){${body}}` });
    const m = new THREE.Mesh(tri, material); m.frustumCulled = false;
    return { u: uniforms, material, draw(target) { renderer.setRenderTarget(target); renderer.render(m, quadCam); } };
  };
  const down = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: -1 } }, `
    vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px*vec2(1.,-1.)).rgb;c/=8.;
    if(k>=0.){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-k)/max(l,1e-4);}gl_FragColor=vec4(c,1.);`,
  'uniform sampler2D t;uniform vec2 px;uniform float k;');
  const up = pass({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `
    vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(b,v+px*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y)));
    gl_FragColor=vec4(texture2D(t,v).rgb+c/16.*.9,1.);`, 'uniform sampler2D t,b;uniform vec2 px;');
  const grade = pass({ t: { value: main.texture }, b: { value: null }, bloom: { value: bloom }, time: { value: 0 }, res: { value: new THREE.Vector2() },
    exposure: { value: 1 }, ...warpUniforms }, `
    vec2 q=v;${warp}
    vec3 c=texture2D(t,q).rgb+texture2D(b,q).rgb*bloom;
    vec2 p=(v-.5)*vec2(min(1.,res.x/res.y),1.);c*=mix(1.,smoothstep(.95,.12,length(p)),${vignette.toFixed(2)});
    c=film(c*exposure);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
    float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453);
    c+=(n-.5)*.022*(1.-.6*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);`,
  `uniform sampler2D t,b;uniform float bloom,time,exposure;uniform vec2 res;${warpHead}${FILM[film]}`);

  const pace = pacer(); let w = 0, h = 0, raf = 0, last = 0, time = 0, seen = true, dead = false;
  function size() {
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = pace.ratio(r.width, r.height);
    w = Math.max(2, Math.round(r.width * dpr)); h = Math.max(2, Math.round(r.height * dpr));
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); main.setSize(w, h);
    chain.forEach((c, i) => c.forEach((t) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))));
    grade.u.res.value.set(w, h); camera.aspect = r.width / r.height; resize?.(camera, r.width, r.height); camera.updateProjectionMatrix();
  }
  function draw(dt) {
    time += dt; update(dt, time); before?.();
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    let src = main;
    chain.forEach(([d], i) => { down.u.t.value = src.texture; down.u.px.value.set(1 / src.width, 1 / src.height); down.u.k.value = i ? -1 : threshold; down.draw(d); src = d; });
    for (let i = chain.length - 2; i >= 0; i--) {
      up.u.t.value = chain[i][0].texture; up.u.b.value = src.texture; up.u.px.value.set(1 / src.width, 1 / src.height); up.draw(chain[i][1]); src = chain[i][1];
    }
    grade.u.b.value = src.texture; grade.u.time.value = time; grade.draw(null);
  }
  function loop(now) {
    raf = 0; if (dead || !seen || document.hidden) return;
    const moving = busy(); if (!moving && !pace.due(now)) { raf = requestAnimationFrame(loop); return; }
    const gap = last ? now - last : 16; last = now;
    if (pace.tick(gap / 1000, moving)) size();
    draw(Math.min(gap / 1000, 0.05));
    if (!raf) raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!manual && !raf && !dead && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  const ro = new ResizeObserver(() => { size(); if (manual && w) draw(0); }); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); io.observe(host);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!dead) lost?.(); });
  return { renderer, scene, camera, canvas, grade: grade.u, pass, size, wake, tick: draw,
    advance(s) { for (; s > 1e-6; s -= 1 / 60) { const dt = Math.min(s, 1 / 60); time += dt; update(dt, time); } },
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake);
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
      main.dispose(); chain.flat().forEach((t) => t.dispose()); tri.dispose(); renderer.dispose(); canvas.remove();
    } };
}

/** A damped spring, stepped finely so it never explodes. */
class Spring {
  constructor(x, k, c) { this.x = this.to = x; this.v = 0; this.k = k; this.c = c; }
  step(dt) { for (let t = dt; t > 1e-6; t -= 1 / 240) { const s = Math.min(t, 1 / 240); this.v += ((this.to - this.x) * this.k - this.v * this.c) * s; this.x += this.v * s; } return this.x; }
  set(x) { this.x = this.to = x; this.v = 0; }
}
