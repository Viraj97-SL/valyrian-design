// Every candidate face set as a small piece of real design, never as a specimen. All names are invented sample data.
export default async function ({ shoot, faces, info, pal, here, grain }) {
  const { join } = await import('node:path');
  // [face, palette, layout, headline, size, weight, extra css for the headline, kicker, detail lines, text face]
  const T = [
    ['imbue', 'sloe', 'label', 'Maison Verrel', 108, 300, '', 'Eau de parfum · 50 ml', ['Sloe skin, bitter almond, cold stone', 'Bottled by hand in small runs'], 'castoro'],
    ['kalnia', 'pistachio-shell', 'menu', 'Gelato', 92, 600, 'font-stretch:112%', 'Sold by the scoop', ['Pistachio|3.20', 'Fig leaf|3.00', 'Burnt honey|3.00', 'Sea salt milk|2.80'], 'petrona'],
    ['redaction', 'carrara-marble', 'paper', 'The open file', 62, 700, '', 'Civic desk · No. 14', ['What the minutes say about the harbour wall, and what they leave out.'], 'atkinsonhyperlegiblenext'],
    ['librecasloncondensed', 'madder-root', 'paper', 'Theatre returns to the old corn hall', 50, 700, '', 'The Evening Ledger', ['Sixty seats, one stove, and a programme that runs until the clocks change.'], 'wittgenstein'],
    ['texturina', 'verdigris-copper', 'label', 'Cold Harbour', 76, 800, '', 'Distillers of dry gin', ['Batch 27 · 43% vol', 'Juniper, kelp, coastal thyme'], 'specialgothic'],
    ['geistserif', 'indigo-cloth', 'poster', 'A year of dark skies', 76, 400, 'letter-spacing:-.025em', 'Upland Observatory', ['Public nights, first Friday'], 'tasaorbiter'],
    ['rozhaone', 'roussillon-ochre', 'sleeve', 'Ochre Hours', 70, 400, '', 'Side A', ['Low tide · Kiln song · The long field'], 'nationalpark'],
    ['grenzegotisch', 'larch-shingle', 'label', 'Mill Lane', 98, 700, '', 'Farmhouse ale', ['Brewed with larch tips', '5.4% · 440 ml'], 'wittgenstein'],
    ['jacquard24', 'cuttlefish-ink', 'sleeve', 'Night Stitch', 84, 400, '', 'A tattoo flash book', ['Forty plates, hand drawn'], 'fragmentmono'],
    ['shrikhand', 'gamboge-resin', 'poster', 'Hot chips, late', 76, 400, '', 'Harbour night market', ['Fridays · 6 until the fryer cools'], 'specialgothic'],
    ['specialgothiccondensedone', 'net-float-glass', 'fare', 'Departures', 82, 400, '', 'Quay 2 · sample times', ['Sker Island|07:40', 'North Landing|09:15', 'The Calf|11:00', 'Sker Island|16:20'], 'specialgothic'],
    ['specialgothicexpandedone', 'gentian-petal', 'poster', 'Row hard', 76, 400, 'text-transform:uppercase', 'Lake club regatta', ['Eights from nine · tea at four'], 'wittgenstein'],
    ['specialgothic', 'salt-crust', 'spec', 'Flats 40 jacket', 54, 700, 'font-stretch:100%', 'Field equipment', ['Shell|recycled nylon', 'Weight|410 g', 'Pockets|6'], 'specialgothic'],
    ['sciencegothic', 'aventurine-glass', 'ticket', 'Fen Mutual', 46, 800, 'font-stretch:150%;text-transform:uppercase', 'Policy document', ['Boat and mooring cover', 'No. 0042 (sample)'], 'castoro'],
    ['boldonse', 'signal-enamel', 'poster', 'Fight night', 54, 400, 'text-transform:uppercase;line-height:1.5', 'Drill Hall', ['Six bouts · doors at seven'], 'specialgothic'],
    ['delagothicone', 'sichuan-peppercorn', 'menu', 'Noodles', 64, 400, '', 'Order at the hatch', ['Dan dan|9.50', 'Cold sesame|8.00', 'Wonton broth|8.50', 'Smacked cucumber|4.00'], 'tasaorbiter'],
    ['bbhbogle', 'basalt-column', 'sleeve', 'Column Sounds', 92, 400, '', 'Live at the quarry', ['Twelve inches · 33 rpm'], 'fragmentmono'],
    ['nationalpark', 'lichen-on-slate', 'sign', 'Ridge path', 66, 800, '', 'Lichen Fell reserve', ['Summit cairn|2.4 km', 'Bird hide|0.8 km', 'Bothy|5.1 km'], 'nationalpark'],
    ['tasaorbiter', 'cyanotype-paper', 'spec', 'Orbit log', 66, 800, '', 'Science museum', ['Gallery|3', 'Exhibit|Armillary', 'Lux|50 max'], 'tasaorbiter'],
    ['atkinsonhyperlegiblenext', 'glacier-flour', 'spec', 'Your appointment', 46, 700, '', 'Clinic · sample letter', ['Date|Tue 12 May', 'Time|10:40', 'Room|B, ground floor'], 'atkinsonhyperlegiblenext'],
    ['zillaslab', 'mustard-seed', 'packet', 'Brown Mustard', 62, 700, '', 'Seed merchant', ['Sow April to May', '2 g · about 600 seeds'], 'zillaslab'],
    ['heptaslab', 'orpiment-crystal', 'poster', 'Record fair', 80, 900, 'letter-spacing:-.03em;line-height:.98', 'Corn Exchange', ['Sunday · 40 crates a table'], 'petrona'],
    ['martianmono', 'whitby-jet', 'spec', 'CAL. 7J', 62, 700, 'font-stretch:100%', 'Movement sheet', ['Jewels|17', 'Beat|18,000', 'Reserve|46 h'], 'martianmono'],
    ['fragmentmono', 'portland-stone', 'ticket', 'Room 4', 60, 400, '', 'Gallery caption', ['Block with ovolo, c. 1790', 'Sample record 118'], 'fragmentmono'],
    ['doto', 'galvanised-steel', 'readout', '21.7°', 120, 800, '', 'Cold store 3', ['Humidity 61% · door shut', 'Sample readings'], 'martianmono'],
    ['jersey10', 'kingfisher-feather', 'fare', 'HOME 3 · AWAY 2', 62, 400, '', 'Sunday league, sample', ['Otters|3', 'Herons|2', 'Corner kicks|7', 'Minutes|90'], 'nationalpark'],
    ['castoro', 'iceland-spar', 'paper', 'On double images', 56, 400, '', 'Field notes in optics', ['A clear crystal laid on a page shows every line twice, and turning it moves only one.'], 'castoro'],
    ['wittgenstein', 'celadon-glaze', 'menu', 'Tea', 80, 600, '', 'Served in celadon', ['Silver needle|6.00', 'Roasted oolong|5.50', 'Green of the hill|4.50', 'Ginger root|4.00'], 'wittgenstein'],
    ['petrona', 'tamarillo-skin', 'label', 'Tamarillo', 70, 600, '', 'Patisserie, baked today', ['Poached fruit on brown butter', 'Sold until it is gone'], 'petrona'],
    ['momosignature', 'sea-lavender', 'packet', 'Marsh & Co', 62, 400, '', 'Dried flowers', ['Cut on the salt marsh', 'One bunch · tied with twine'], 'tasaorbiter'],
    ['pinyonscript', 'carrara-marble', 'ticket', 'Ada & Robin', 68, 400, '', 'Together with their families', ['The long room, four o’clock', 'Sample invitation'], 'castoro'],
    ['rampartone', 'indigo-cloth', 'poster', 'Matsuri', 92, 400, '', 'Summer street fair', ['Lanterns from dusk'], 'nationalpark'],
  ].filter(([f]) => info[f]);
  const row = (s) => { const [a, b] = s.split('|'); return b === undefined ? `<p>${a}</p>` : `<p class="r"><span>${a}</span><i></i><b>${b}</b></p>`; };
  const tile = ([f, pid, layout, head, size, weight, extra, kicker, lines, tf], n) => {
    const c = pal[pid];
    const h = `<h3 style="font:${weight} ${size}px/.98 '${info[f].name}';${extra}">${head}</h3>`;
    return `<div class="cell"><div class="piece ${layout}" style="--g:${c.ground};--s:${c.surface};--t:${c.text};--m:${c.muted};--a:${c.link};--a2:${c.accent2};font-family:'${info[tf].name}'">
      <div class="in"><p class="k">${kicker}</p>${h}<div class="d">${lines.map(row).join('')}</div></div></div>
      <p class="name"><b>${n}. ${info[f].name}</b><span>with ${info[tf].name}</span></p></div>`;
  };
  for (let k = 0; k * 12 < T.length; k++) {
    const part = T.slice(k * 12, k * 12 + 12);
    const css = `<style>${faces([...new Set(part.flatMap((t) => [t[0], t[9]]).concat('martianmono', 'tasaorbiter'))])}
    *{margin:0;padding:0;box-sizing:border-box}body{width:1600px;background:#171513;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:16px;color:#eee}
    .piece{height:390px;background:${grain(0.8, 0.09)},linear-gradient(150deg,var(--s),var(--g) 70%);color:var(--t);padding:18px;position:relative;box-shadow:0 14px 24px -14px #000}
    .in{height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:10px}h3{text-wrap:balance}.k{font-size:15px;color:var(--a)}.d{font-size:17px;line-height:1.4;color:var(--t)}
    .r{display:flex;align-items:baseline;gap:8px}.r i{flex:1;border-bottom:2px dotted color-mix(in srgb,var(--t) 40%,transparent)}.r b{font-variant-numeric:tabular-nums}
    .label .in,.ticket .in,.packet .in{text-align:center;align-items:center;justify-content:center;gap:18px;border:1.5px solid var(--t);outline:1px solid var(--t);outline-offset:5px;padding:18px}
    .ticket .in{border-style:dashed;outline:0}.packet .in{border-width:8px 1.5px 1.5px;outline:0}
    .sleeve .in{justify-content:flex-end}.sleeve::after{content:"";position:absolute;right:26px;top:26px;width:130px;height:130px;border-radius:50%;background:radial-gradient(circle,var(--a2) 0 24px,var(--g) 25px 27px,#0b0b0b 28px),#0b0b0b;box-shadow:inset 0 0 0 9px #191919,inset 0 0 0 11px #050505,0 8px 16px -6px #000}
    .poster .in{justify-content:space-between}.poster h3{margin:auto 0}
    .paper .in{justify-content:flex-start;gap:16px}.paper .k{border-bottom:3px double var(--t);padding-bottom:8px;color:var(--t)}
    .fare h3,.sign h3,.menu h3,.spec h3{border-bottom:3px solid var(--t);padding-bottom:10px}.fare .d,.sign .d,.menu .d,.spec .d{flex:1;display:flex;flex-direction:column;justify-content:space-around}
    .readout .in{justify-content:center;gap:22px}.readout h3{color:var(--t)}
    .name{display:flex;justify-content:space-between;gap:10px;padding:9px 2px 0;font:13px 'TASA Orbiter'}.name span{color:#a9a39a}</style>`;
    await shoot(css + part.map((t, i) => tile(t, k * 12 + i + 1)).join(''), 1600, join(here, `faces-${k + 1}.webp`), 86);
  }
}
