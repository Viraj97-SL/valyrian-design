// Stage 1 mock-ups: ?p=<piece>&v=d|m|s (desktop, phone, states). Static pictures of the design, not the pieces.
import { use, families } from '/assets/button-set/core.js';
const q = new URLSearchParams(location.search), P = q.get('p'), V = q.get('v') ?? 'd', phone = V === 'm';
const m = document.getElementById('m');
const at = (x, y, w, h, html, cls = '', style = '') => `<div class="a ${cls}" style="left:${x}px;top:${y}px;width:${w}px;${h ? `height:${h}px;` : ''}${style}">${html}</div>`;
const NOTE = 'Sample. Nothing is sent and nothing you type is kept.';
const tick = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4.500 4.500L19 7"/></svg>';
const box = (fam, on, rad) => on ? `<span class="wrap"><span class="vb cx ${rad ? 'rad' : ''}" data-family="${fam}" data-kind="primary" data-size="md">${rad ? '<span class="dot"></span>' : tick}</span></span>` : `<span class="sock ${rad ? 'rad' : ''}"></span>`;

function month(y, mo, c, r, price, mark) {
  const first = (new Date(Date.UTC(y, mo, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  let h = `<div class="month" style="--c:${c}px;--r:${r}px;${r < 60 ? '--n:19px' : ''}">` + ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<b>${d}</b>`).join('') + '<span></span>'.repeat(first);
  for (let d = 1; d <= n; d++) { const k = mark(mo, d); h += `<span class="d ${k}"><i>${d}</i>${k.includes('past') ? '' : `<s>${k.includes('shut') ? 'closed' : '£' + price(mo, d)}</s>`}</span>`; }
  return h + '</div>';
}
const price = (mo, d) => (mo === 11 ? (d === 31 ? 165 : 110) : d === 1 ? 165 : [1, 2, 8, 9, 15, 16, 22, 23, 29, 30].includes(d) ? 120 : 95);
const mark = (mo, d) => {
  if (mo === 11) return d < 24 ? 'past' : d < 27 ? 'past' : d === 29 ? 'in-range from end' : d > 29 ? 'in-range' : '';
  return d === 1 ? 'in-range' : d === 2 ? 'in-range to end' : d >= 11 && d <= 14 ? 'shut' : '';
};
const stayFields = (narrow) => `<div class="row" style="gap:10px"><label class="lab" style="flex:1">Check in<span class="in" style="font-weight:400;margin-top:4px">29/12/2026</span></label><label class="lab" style="flex:1">Check out<span class="in" style="font-weight:400;margin-top:4px">02/01/2027</span></label></div>`;
const stayCard = () => `<h1 style="font-family:gara;font-size:31px">4 nights,<br>£550</h1>
  <p style="margin:8px 0 14px">Tue 29 December 2026 to<br>Sat 2 January 2027</p>${stayFields()}
  <p class="h" style="margin:10px 0">Type the dates or pick them in the diary. At least 3 nights over New Year.</p>
  <dl class="sum" style="border-top:1px solid #cfc5ac;padding-top:10px;margin-bottom:14px"><dt>29 and 30 Dec, £110 each</dt><dd>£220</dd><dt>31 Dec and 1 Jan, £165 each</dt><dd>£330</dd></dl>
  <span class="btn" style="width:100%">Ask for these nights</span><p class="say" style="margin-top:10px">${NOTE}</p>`;

const PIECES = {
  'stay-diary': {
    bg: 'diary', size: { d: [1440, 900], m: [390, 1180] },
    d: () => at(116, 156, 440, 0, '<div class="lab">Dates of your stay</div><h1 style="font-family:gara;font-size:34px;font-weight:500;margin-top:6px">December 2026</h1>') +
      at(116, 232, 0, 0, month(2026, 11, 60, 82, price, mark)) +
      at(603, 156, 440, 0, '<div class="row" style="justify-content:space-between"><span class="h">Struck through: gone. Hatched: closed.</span><span class="row"><span class="btn q" aria-label="Earlier">‹</span><span class="btn q" aria-label="Later">›</span></span></div><h1 style="font-family:gara;font-size:34px;font-weight:500;margin-top:0">January 2027</h1>') +
      at(603, 232, 0, 0, month(2027, 0, 60, 82, price, mark)) + at(1132, 162, 246, 0, stayCard()),
    m: () => at(28, 126, 334, 0, '<div class="lab">Dates of your stay</div><div class="row" style="justify-content:space-between;margin-top:6px"><span class="btn q">‹</span><h1 style="font-family:gara;font-size:25px;font-weight:600">December 2026</h1><span class="btn q">›</span></div>') +
      at(27, 200, 0, 0, month(2026, 11, 48, 56, price, mark)) +
      at(27, 560, 336, 0, '<p class="h">Check in Tue 29 December. Now choose a check out, at least 3 nights later. January follows.</p>') +
      at(30, 756, 330, 0, stayCard()),
    s: () => [
      ['Choosing: 2 nights is too short', `<div style="margin-left:-4px">${month(2027, 0, 42, 48, price, (mo, d) => d === 5 ? 'in-range from end' : d === 6 ? 'in-range' : d === 7 ? 'in-range to end focus' : d > 1 && d < 5 ? '' : '').replace(/<span class="d [^"]*"><i>(1[5-9]|[23]\d)<\/i>.*?<\/span>/g, '')}</div><p class="err">2 nights is too short. The shortest stay here is 3 nights: choose 8 January or later.</p>`],
      ['A closed night in the way', `<span class="lab">Check out</span><span class="in bad">12/01/2027</span><p class="err">The house is closed from 11 to 14 January. Check out by 11 January.</p><span class="lab">Typed or autofilled</span><span class="in">12 Jan 2027</span><p class="h">Read as a calendar date, never a time, so no time zone can move it a day.</p>`],
      ['Disabled and read-only', `<span class="lab">Dates of your stay (disabled)</span><span class="in off">Choose a room first</span><span class="lab">Your booking (read-only)</span><span class="in ro">29 December 2026 to 2 January 2027</span><p class="h">Form values: stay-from=2026-12-29, stay-to=2027-01-02. A screen reader hears "Tuesday 29 December 2026, £110, check in".</p>`],
    ],
  },
  'upload-folder': {
    bg: 'folder', size: { d: [1440, 900], m: [390, 900] },
    d: () => at(218, 168, 410, 0, '<h1 style="font-family:atk;font-size:30px">Add your drawings</h1><p class="h" style="margin-top:8px;font-size:15px">PDF, PNG or JPG. Up to 10 MB each, 6 files.</p>') +
      at(218, 280, 410, 420, '<svg width="54" height="64" viewBox="0 0 54 64" fill="none" stroke="#4d4535" stroke-width="2.500" aria-hidden="true"><path d="M5 3h30l14 14v44H5zM35 3v14h14M27 50V30M18 38l9-9 9 9"/></svg><p style="font-weight:700;font-size:19px">Drop files here, or paste them</p><span class="btn focus">Choose files</span><p class="h">On a phone this opens your camera and files.</p>', 'drop') +
      at(218, 728, 410, 0, `<p class="say">${NOTE} The upload is acted out.</p>`) +
      at(728, 172, 500, 0, '<div class="row" style="justify-content:space-between"><span class="name">ground-floor-plan.pdf</span><span class="ok">✓ Uploaded</span></div><p class="h" style="margin:6px 0 14px">2.4 MB</p><span class="btn q" aria-label="Remove ground-floor-plan.pdf">Remove</span>', 'slip') +
      at(732, 340, 500, 0, '<div class="row" style="justify-content:space-between"><span class="name">north-elevation.png</span><span>62%</span></div><p class="h" style="margin:4px 0 10px">4.1 of 6.6 MB</p><div class="bar"><i style="width:62%"></i></div><p style="margin-top:12px"><span class="btn q">Cancel</span></p>', 'slip') +
      at(742, 508, 500, 0, '<div class="row" style="justify-content:space-between"><span class="name">site-photograph-from-the-lane.jpg</span><span class="stamp">NOT SENT</span></div><p class="err" style="margin:8px 0 14px">The connection dropped at 3.0 of 5.2 MB. The file is still here.</p><div class="row"><span class="btn">Try again</span><span class="btn q">Remove</span></div>', 'slip') +
      at(728, 700, 500, 0, '<p class="lab">3 of 6 files. 1 needs you.</p>'),
    m: () => at(38, 128, 314, 172, '<h1 style="font-family:atk;font-size:23px">Add your drawings</h1><p class="h">PDF, PNG or JPG, 10 MB each</p><span class="btn">Choose files</span><p class="h">Camera, photos or files</p>', 'drop', 'gap:6px') +
      at(42, 344, 306, 0, '<div class="name lab">ground-floor-plan.pdf</div><div class="row" style="justify-content:space-between;margin-top:8px"><span class="ok">✓ Uploaded, 2.4 MB</span><span class="btn q">Remove</span></div>', 'slip') +
      at(42, 470, 306, 0, '<div class="row" style="justify-content:space-between"><span class="lab">north-elevation.png</span><span>62%</span></div><div class="bar" style="margin:8px 0"><i style="width:62%"></i></div><span class="btn q">Cancel</span>', 'slip') +
      at(42, 616, 306, 0, '<div class="row" style="justify-content:space-between"><span class="lab">site-photo.jpg</span><span class="stamp">NOT SENT</span></div><p class="err" style="margin:6px 0">The connection dropped.</p><div class="row"><span class="btn">Try again</span><span class="btn q">Remove</span></div>', 'slip') +
      at(24, 772, 342, 0, `<p class="say" style="color:#101a12;font-weight:600">${NOTE}</p>`),
    s: () => [
      ['Refused before sending', '<span class="lab">Add your drawings</span><span class="in bad">survey.dwg</span><p class="err">survey.dwg was not added. Use PDF, PNG or JPG.</p><p class="err">aerial.png was not added. It is 14 MB and the most is 10 MB.</p>'],
      ['Dragging over, and full', '<div class="drop" style="height:90px;background:#e7eef8;border-color:#1f4d8f"><b>Let go to add 2 files</b></div><p class="h">6 of 6 files. Remove one to add another.</p><span class="in off">Choose files</span>'],
      ['Disabled and read-only', '<span class="lab">Disabled</span><span class="in off">Drawings open after step 1</span><span class="lab">Read-only</span><span class="in ro">ground-floor-plan.pdf, 2.4 MB</span><p class="h">A real file input keeps the files in the form, under its name. Each result is announced once, not every percent.</p>'],
    ],
  },
  'drawer-select': {
    bg: 'drawers', size: { d: [1440, 900], m: [390, 960] },
    d: () => ['Salad leaves', 'Cut flowers', 'Roots'].map((t, i) => at(113 + i * 440, 749, 334, 48, `<div><small>Drawer ${i + 10}</small><span>${t}</span></div>`, 'holder')).join('') + holder(113, 119, 'Vegetable', 'Climbing bean', true) + holder(553, 119, 'Herbs, choose any', '3 chosen') + holder(993, 119, 'Sowing month', 'April') +
      at(88, 190, 384, 0, '<p class="h" style="margin:0 0 6px 12px">Type to jump. Esc closes.</p><ul>' + [['Beetroot'], ['Broad bean'], ['Climbing bean', 'at'], ['Courgette'], ['Kale'], ['Leek'], ['Parsnip, sold out', 'no'], ['Radish']].map(([t, k = '']) => `<li class="opt ${k}"><span class="t">${t}</span>${k === 'at' ? '✓' : ''}</li>`).join('') + '</ul>') +
      at(528, 190, 384, 0, '<p class="h" style="margin:0 0 6px 12px">Space ticks. Choose up to 4.</p><ul>' + [['Basil', 1], ['Chervil'], ['Chives', 1], ['Coriander'], ['Dill', 1], ['Lovage'], ['Parsley, flat'], ['Parsley, curled'], ['Sorrel'], ['Sweet marjoram'], ['Thyme']].map(([t, on]) => `<li class="opt ${on ? 'on' : ''}"><span class="x">${on ? '✓' : ''}</span><span class="t">${t}</span></li>`).join('') + '</ul>') +
      at(1004, 196, 344, 0, '<h1 style="font-family:fra">Your seed list</h1><p style="margin:6px 0 14px">A sample seed shop. Three herbs chosen.</p>' + ['Basil', 'Chives', 'Dill'].map((t) => `<div class="tag" style="margin-bottom:10px">${t}<b aria-label="Remove ${t}">×</b></div>`).join('') + `<p style="margin:12px 0">On a phone, a tap opens the phone's own picker.</p><span class="btn">Save list</span><p class="say" style="margin-top:12px">${NOTE}</p>`),
    m: () => holder(59, 143, 'Vegetable', 'Climbing bean', true, 272) +
      at(30, 212, 330, 0, '<ul>' + [['Beetroot'], ['Broad bean'], ['Climbing bean', 'at'], ['Courgette'], ['Kale'], ['Parsnip, sold out', 'no'], ['Radish']].map(([t, k = '']) => `<li class="opt ${k}"><span class="t">${t}</span>${k === 'at' ? '✓' : ''}</li>`).join('') + '</ul>') +
      holder(59, 647, 'Herbs, choose any', '3 chosen', false, 272) +
      at(40, 730, 310, 0, ['Basil', 'Chives', 'Dill'].map((t) => `<div class="tag" style="margin-bottom:8px">${t}<b>×</b></div>`).join('') + `<p class="say" style="color:#22201c">${NOTE}</p>`),
    s: () => [
      ['Closed, with help and error', '<span class="lab">Vegetable</span><span class="in bad">Choose a vegetable ▾</span><p class="err">Choose a vegetable to carry on.</p><p class="h">Under it is a real &lt;select&gt;: name, required, autofill and the phone picker all work.</p>'],
      ['Disabled and read-only', '<span class="lab">Sowing month (disabled)</span><span class="in off">Choose a vegetable first</span><span class="lab">Herbs (read-only)</span><span class="in ro">Basil, chives, dill</span><p class="h">Read-only still sends its value with the form.</p>'],
      ['Longest words', '<span class="lab">Gemüsesorte</span><span class="in">Stangenbohnensaatgutmischung… ▾</span><span class="lab">Herbs, 12 chosen</span><div class="tag">Sweet marjoram<b>×</b></div><p class="h">Long names end in an ellipsis in the holder and wrap in the list.</p>'],
    ],
  },
  'choice-sets': {
    bg: 'cloth', size: { d: [1440, 900], m: [390, 1010] },
    d: () => at(130, 176, 556, 0, `<h1 style="font-family:fra;font-size:32px">Wrap it as a present</h1><p class="h" style="margin:6px 0 16px">A sample shop. Material shown: stitched leather.</p>${order()}<p class="say" style="margin-top:14px">${NOTE}</p>`) +
      at(818, 180, 500, 0, `<h1 style="font-family:fra;font-size:24px;margin-bottom:6px">Fifteen materials</h1><p class="h" style="margin-bottom:14px">The same two controls, from the button set.</p>${materials(3, 86)}`),
    m: () => at(34, 108, 322, 0, `<h1 style="font-family:fra;font-size:25px">Wrap it as a present</h1><p class="h" style="margin:4px 0 10px">A sample shop. Material: leather.</p>${order()}<p class="say" style="margin-top:10px">${NOTE}</p>`) +
      at(30, 642, 330, 0, `<h1 style="font-family:fra;font-size:19px;margin-bottom:6px">Fifteen materials</h1>${materials(3, 60)}`),
    s: () => [
      ['Rest, hover and focus', `<span class="ch">${box('leather', 0)}Not chosen</span><span class="ch">${box('leather', 1)}Chosen</span><span class="ch"><span class="sock" style="background:#f6efdc;box-shadow:0 0 0 2px #22201c"></span>Hover on an empty box</span><span class="ch"><span class="focus" style="border-radius:8px;display:flex">${box('leather', 1)}</span>Chosen and focused</span>`],
      ['Error and mixed', `<span class="leg">Extras</span><p class="err">Choose at least one extra, or go back a step.</p><span class="ch">${box('tin', 0)}Gift note</span><span class="ch"><span class="wrap"><span class="vb cx" data-family="tin" data-kind="primary" data-size="md"><span style="position:relative;width:16px;height:4px;background:currentColor"></span></span></span>All extras (some chosen)</span>`],
      ['Disabled and read-only', `<span class="ch" style="opacity:.5">${box('enamel', 1)}Chosen, disabled</span><span class="ch" style="opacity:.5">${box('enamel', 0)}Empty, disabled</span><span class="ch"><span class="wrap" style="filter:none">${box('enamel', 1)}</span>Chosen, read-only</span><p class="h">Native inputs under the material, so keys, form values and screen readers behave as usual. Read-only is held by script and said aloud.</p>`],
    ],
  },
  'code-tiles': {
    bg: 'stone', size: { d: [1440, 900], m: [390, 740] },
    d: () => at(430, 96, 580, 0, `<h1 style="font-family:fra;font-size:32px">Type the code we emailed</h1><p style="margin:8px 0 12px;font-size:16px">Sent to <b>sam@example.org</b>. Six digits, good for 10 minutes. <u>Use another address</u></p><p style="background:#f1e7c8;border-radius:8px;padding:10px 14px"><b>This is a demo. No email is sent and nothing you type is kept.</b> Any six digits work.</p>`) + digits(267, 421, 154, 136, 164, 76) +
      at(510, 690, 420, 0, '<div style="text-align:center"><span class="btn focus" style="width:100%">Sign in</span><p class="h" style="margin-top:14px">Paste the whole code, or let your phone or password manager fill it.</p><p style="margin-top:8px">No email? <u>Send again in 24 s</u></p></div>'),
    m: () => at(30, 108, 330, 0, '<h1 style="font-family:fra;font-size:24px">Type the code we emailed</h1><p style="margin:6px 0">Sent to <b>sam@example.org</b></p><p style="background:#f1e7c8;border-radius:8px;padding:8px 10px;font-size:13.5px"><b>Demo. No email is sent and nothing you type is kept.</b></p>') + digits(20, 334, 60, 50, 94, 40) +
      at(34, 504, 322, 0, '<span class="btn" style="width:100%">Sign in</span><p class="h" style="margin-top:14px">Paste the whole code, or tap the code your keyboard offers.</p><p style="margin-top:10px">No email? <u>Send again in 24 s</u></p><p style="margin-top:8px"><u>Use another address</u></p>'),
    s: () => [
      ['Step 1: the address', '<label class="lab">Email</label><span class="in">sam@example.org</span><p class="h">autocomplete="username", so a password manager fills it.</p><span class="btn">Email me a code</span><p class="err">Enter an email address, like name@example.org.</p>'],
      ['Wrong, expired, checking', '<span class="lab">Code</span><span class="in bad" style="font-family:mono;letter-spacing:.5em">481902</span><p class="err">That code is not right. 2 tries left.</p><p class="err">This code has expired. <u>Send a new one</u></p><span class="btn q">Checking…</span>'],
      ['Disabled and read-only', '<span class="lab">Disabled: too many tries</span><span class="in off">Wait 5 minutes</span><span class="lab">Read-only: checking</span><span class="in ro" style="font-family:mono;letter-spacing:.5em">481902</span><p class="h">One real input under six tiles: one tab stop, one name, "one-time-code" for autofill. The code is cleared after use.</p>'],
    ],
  },
  'card-counter': {
    bg: 'slate', size: { d: [1440, 900], m: [390, 820] },
    d: () => at(120, 230, 640, 404, `<div class="a emb" style="left:52px;top:36px;font-size:19px">SAMPLE CARD</div><div class="a emb" style="left:52px;top:220px;font-size:42px;white-space:nowrap">4111 1111 11<span style="opacity:.55">•• ••••</span></div><div class="a cap" style="left:52px;top:298px">Name on card</div><div class="a emb" style="left:52px;top:316px;font-size:24px">SAM EXAMPLE</div><div class="a cap" style="left:420px;top:298px">Expires</div><div class="a emb" style="left:420px;top:316px;font-size:24px">09/29</div>`, '', 'rotate:-2deg') +
      at(896, 196, 408, 0, cardForm()),
    m: () => at(16, 96, 358, 226, `<div class="a emb" style="left:28px;top:22px;font-size:13px">SAMPLE CARD</div><div class="a emb" style="left:28px;top:128px;font-size:22px;white-space:nowrap">4111 1111 11<span style="opacity:.55">•• ••••</span></div><div class="a emb" style="left:28px;top:178px;font-size:15px">SAM EXAMPLE</div><div class="a emb" style="left:258px;top:178px;font-size:15px">09/29</div>`, '', 'rotate:-1.2deg') +
      at(32, 368, 326, 0, cardForm()),
    s: () => [
      ['Wrong number', '<span class="lab">Card number</span><span class="in bad" style="font-family:mono">4111 1111 1111 1112</span><p class="err">Check the number. The last digit does not match the others.</p><span class="lab">Expires</span><span class="in bad">09/19</span><p class="err">That date has passed.</p>'],
      ['Paste and autofill', '<span class="lab">Pasted "4111-1111 1111.1111"</span><span class="in focus" style="font-family:mono">4111 1111 1111 1111</span><p class="h">Spaces and dashes are cleaned, the caret stays put, 13 to 19 digits fit. Each box has its cc-* name for autofill.</p>'],
      ['Disabled and read-only', '<span class="lab">Disabled</span><span class="in off">Choose card as the way to pay</span><span class="lab">Read-only: saved card</span><span class="in ro" style="font-family:mono">•••• •••• •••• 1111</span><p class="h">The inputs have no name, so the number is never part of the form. The form only learns "card ready".</p>'],
    ],
  },
};
function holder(x, y, k, v, open, w = 334) { return at(x, y, w, 48, `<div><small>${k}</small><span>${v}</span></div><em aria-hidden="true">${open ? '▲' : '▼'}</em>`, `holder ${open ? 'focus' : ''}`); }
function order() {
  const c = (on, t, p = '', rad = 0) => `<span class="ch">${box('leather', on, rad)}${t}<span class="p">${p}</span></span>`;
  return `<span class="leg">Paper</span>${c(0, 'Plain brown', 'free', 1)}${c(1, 'Marbled', '£3', 1)}${c(0, 'Linen wrap', '£6', 1)}<span class="leg" style="margin-top:14px">Extras</span>${c(1, 'Gift note, written by hand', '£1')}${c(1, 'Leave the price off the slip')}${c(0, 'Dried flower sprig', '£2')}<span class="btn" style="margin-top:12px">Add to the parcel</span>`;
}
function materials(cols, h) {
  return `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);row-gap:0">` + families.map((f) => `<div style="height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${h > 70 ? 8 : 3}px"><span class="row" style="gap:14px">${box(f, 1)}${box(f, 1, 1)}</span><span class="say">${f}</span></div>`).join('') + '</div>';
}
function digits(x, y, step, w, h, size) {
  return [...'4819'].map((d, i) => at(x + i * step, y, w, h, d, 'digit', `font-size:${size}px`)).join('') + at(x + 4 * step, y, w, h, `<span class="caret" style="height:${size * .8}px"></span>`, 'digit', 'outline:3px solid #1c5bd9;outline-offset:2px;border-radius:12px');
}
function cardForm() {
  const f = (l, v, extra = '', w = '') => `<label class="lab" style="display:block;margin-top:10px;${w}">${l}<span class="in ${extra}" style="margin-top:4px;font-weight:400;font-family:mono">${v}</span></label>`;
  return `<h1>Pay by card</h1><p style="margin:8px 0 2px;background:#e7ecd9;border-radius:8px;padding:8px 12px;font-size:13.5px"><b>Demo. Your card number stays in this page: it is not sent and not kept.</b></p>${f('Card number', '4111 1111 11', 'focus')}<p class="h" style="margin-top:6px">Long number on the front. Paste is fine.</p><div class="row">${f('Expires (MM/YY)', '09/29', '', 'flex:1')}${f('Security code', '•••', '', 'flex:1')}</div>${f('Name on card', 'Sam Example')}<p style="margin-top:16px"><span class="btn" style="width:100%">Check the card</span></p>`;
}

const piece = PIECES[P];
if (V === 's') {
  m.className = 'sheet'; m.style.cssText = 'width:1200px';
  m.innerHTML = piece.s().map(([t, h]) => `<section><h2>${t}</h2>${h}</section>`).join('');
} else {
  const [w, h] = piece.size[V];
  m.style.cssText = `width:${w}px;height:${h}px;background-image:url(/bg/${piece.bg}-${V}.png)`;
  m.innerHTML = piece[V]();
}
m.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="rough"><feTurbulence baseFrequency=".5" numOctaves="2"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></svg>');
await Promise.all(families.map((f) => use(m, f)));
await document.fonts.ready;
await Promise.all(['d', 'm'].includes(V) ? [new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = `/bg/${piece.bg}-${V}.png`; })] : []);
document.body.dataset.ready = '1';
