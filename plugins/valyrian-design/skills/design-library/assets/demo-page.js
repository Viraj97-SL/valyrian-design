// The one small page every theme direction is shown on. All names and figures are invented sample data.
// Plain script, so it works from a file:// page: call vdPage(direction, { image, caption, price }).
globalThis.vdPage = (id, { scheme = 'light', image, caption = 'House number, fired enamel', price = '£48' } = {}) => {
  const hours = [['9', 38], ['10', 74], ['11', 121], ['12', 148], ['13', 96], ['14', 61]];
  const top = Math.max(...hours.map((h) => h[1]));
  const screws = '<i class="vd-screw" aria-hidden="true"></i>'.repeat(4);
  const stalls = [['Kettle &amp; Clay', 'Bowls', '9:00'], ['North Loaf', 'Rye bread', '8:30'], ['Tar and Twine', 'Rope work', '10:00'], ['Sloe Room', 'Cordials', '9:30']];
  return `<article class="vd-page" data-direction="${id}" data-scheme="${scheme}"><div class="vd-inner">
<header class="vd-header"><span class="vd-mark">The Quay Rooms</span><nav aria-label="Sample"><a href="#market">Market</a><a href="#stalls">Stalls</a><a href="#visit">Visit</a></nav><button type="button" class="vd-btn vd-primary">Book a stall</button></header>
<main class="vd-main">
<section class="vd-title"><p class="vd-kicker">Saturdays, by the harbour</p><h1>Made by hand. Sold on Saturday.</h1><p class="vd-lede">Thirty stalls under one roof. Come for the makers, stay for the bread.</p>
<div class="vd-actions"><button type="button" class="vd-btn vd-primary">Plan a visit</button><button type="button" class="vd-btn">See the stalls</button><a href="#how">How it works</a></div></section>
<figure class="vd-card">${screws}<img src="${image}" alt="${caption}"><figcaption><h2>${caption}</h2><span class="vd-price">${price}</span><small>Stall 14 · six left this week</small></figcaption></figure>
<form class="vd-form" onsubmit="return false"><label for="vd-email-${id}-${scheme}">Your email</label><div class="vd-field"><input id="vd-email-${id}-${scheme}" type="email" autocomplete="off" value="sam@example.org"><button type="submit" class="vd-btn">Join the list</button></div><small>One note a week, on Fridays.</small></form>
<section class="vd-chart">${screws}<h2>Visitors by hour</h2><ul class="vd-bars">${hours.map(([h, v]) => `<li class="${v === top ? 'top' : ''}" style="--v:${Math.round((v / top) * 90)}"><b>${v}</b><i></i>${h}:00</li>`).join('')}</ul></section>
<section class="vd-table">${screws}<h2>This Saturday</h2><table><thead><tr><th>Stall</th><th>Sells</th><th>Opens</th></tr></thead><tbody>${stalls.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></section>
<blockquote class="vd-quote"><p>“I had sold out of bowls before the kettle boiled.”</p><cite>A stallholder. Sample quotation.</cite></blockquote>
</main>
<footer>All content on this page is sample data.</footer>
</div></article>`;
};
// What each direction shows in its card: the picture is the render of its own material.
globalThis.VD_CARDS = {
  'spar-bench': ['Clear desk lens, boxed', '£64'], 'stone-chambers': ['Carved block, Portland', '£220'], 'glacier-clinic': ['Mineral water, two jars', '£9'],
  'harbour-noticeboard': ['Glass net float', '£36'], 'antiquarian-case': ['Jet brooch, cut by hand', '£210'], 'signal-cabin': ['House number, fired enamel', '£48'],
  'orpiment-press': ['Mineral poster, two inks', '£18'], 'kiln-room': ['Tea bowl, celadon', '£32'], 'dye-works': ['Indigo throw, tie dyed', '£85'],
  'night-gig': ['Sloe cordial, 50 cl', '£12'], 'trail-head': ['Larch shingles, ten', '£27'], 'seed-merchant': ['Brown mustard, 2 g', '£2.40'],
};
