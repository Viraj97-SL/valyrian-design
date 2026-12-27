// Every material palette on its own rendered object, with roles, measured contrast and the data ramp.
export default async function ({ shoot, faces, palettes, pal, here, img, floor2, contrast, labelOn }) {
  const { join } = await import('node:path');
  const font = faces(['tasaorbiter', 'geistserif', 'martianmono']);
  const card = (p, n) => {
    const c = pal[p.id];
    const ratio = (fg, bg) => floor2(contrast(c[fg], c[bg]));
    const roles = ['ground', 'surface', 'text', 'muted', 'accent', 'accent2'];
    return `<figure style="background:${c.ground};color:${c.text}">
      <img src="${img(p.id)}">
      <figcaption>
        <h2><b>${n}</b>${p.name}</h2>
        <p style="color:${c.muted}">${p.trade}</p>
        <div class="sw">${roles.map((r) => `<span style="background:${c[r]};color:${labelOn(c[r])}">${r}<br>${c[r].slice(1)}</span>`).join('')}</div>
        <div class="low" style="background:${c.surface}">
          <span>text ${ratio('text', 'surface')}</span><span style="color:${c.muted}">muted ${ratio('muted', 'surface')}</span><span style="color:${c.link}">link ${ratio('link', 'surface')}</span><span style="color:${c.link2}">link2 ${ratio('link2', 'surface')}</span>
          <i>${[1, 2, 3, 4, 5].map((i) => `<u style="background:${c[`data-${i}`]};height:${6 + i * 4}px"></u>`).join('')}</i>
        </div>
      </figcaption></figure>`;
  };
  const css = `<style>${font}*{margin:0;padding:0;box-sizing:border-box}body{background:#0e0e0e;display:grid;grid-template-columns:repeat(3,520px);gap:10px;padding:10px;width:max-content;font:13px/1.35 "TASA Orbiter"}
    figure img{width:520px;height:390px;display:block}figcaption{padding:12px 16px 16px}h2{font:400 27px/1.1 "Geist Serif";display:flex;gap:10px;align-items:baseline}h2 b{font:12px "Martian Mono";opacity:.7}
    .sw{display:grid;grid-template-columns:repeat(6,1fr);margin:10px 0 0;box-shadow:0 0 0 1px rgba(127,127,127,.45)}.sw span{font:9px/1.5 "Martian Mono";padding:7px 5px;font-stretch:80%}
    .low{display:flex;gap:14px;align-items:flex-end;padding:8px 10px;margin-top:8px;font-weight:700}.low i{margin-left:auto;display:flex;gap:3px;align-items:flex-end}.low u{width:14px;display:block}</style>`;
  for (let k = 0; k < 3; k++) await shoot(css + palettes.slice(k * 10, k * 10 + 9).map((p, i) => card(p, k * 10 + i + 1)).join('') + card(palettes[k * 10 + 9], k * 10 + 10), 1600, join(here, `palettes-${k + 1}.webp`), 84);
}
