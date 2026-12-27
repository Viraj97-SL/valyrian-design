// A furniture shop confirms an order for things it builds to order. Sample data.
const SITE = 'https://example.com/tallow-and-plank';

const order = { ref: 'TP-1048', name: 'Sam', placed: '3 March', build: 'Monday 8 March', delivery: 'the week of 29 March' };
const items = [
  { file: 'chair', name: 'Wedge armchair', detail: 'Oak, tomato fabric', size: '74 wide, 80 deep, 86 cm high', price: 640, alt: 'Oak armchair with tomato cushions' },
  { file: 'shelf', name: 'Wedged shelf', detail: 'Oak', size: '90 wide, 34 deep, 170 cm high', price: 420, alt: 'Open oak shelf' },
];
const delivery = 45;
const total = items.reduce((sum, i) => sum + i.price, delivery);
const pounds = (n) => `£${n.toLocaleString('en-GB')}`;
const steps = [
  { when: '3 March', what: 'Ordered', done: true },
  { when: '8 March', what: 'We start building' },
  { when: '29 March', what: 'Delivery week' },
];

export default {
  id: 'order-confirmed',
  kind: 'transactional',
  brand: 'Tallow & Plank',
  subject: `Order ${order.ref}: your chair has a start date`,
  from: 'Tallow & Plank <workshop@example.com>',
  replyTo: 'workshop@example.com',
  preheader: 'We start building on 8 March. Cancel free until then.',
  theme: {
    radius: 40,
    phoneBig: 42,
    light: { page: '#c3d0c7', paper: '#f4f6f2', sage: '#dce5df', ink: '#16302a', soft: '#44584f', accent: '#1f3d32', accentInk: '#f4f6f2', tomato: '#a8361a', tomatoInk: '#fff6f2', line: '#c5d1c8' },
    dark: { page: '#0a1411', paper: '#12221d', sage: '#1a3029', ink: '#eef3ee', soft: '#b4c4ba', accent: '#dce5df', accentInk: '#16302a', tomato: '#ff8a66', tomatoInk: '#2a0d04', line: '#31493f' },
    type: {
      display: { web: 'Bricolage', stack: "'Arial Narrow',Arial,Helvetica,sans-serif", weight: 700 },
      body: { web: 'Figtree', stack: "'Segoe UI',Helvetica,Arial,sans-serif" },
    },
    faces: [
      { family: 'Bricolage', file: 'bricolagegrotesque.woff2', weight: '200 800' },
      { family: 'Figtree', file: 'figtree.woff2', weight: '300 900' },
    ],
  },
  rows: (k) => {
    const { text, band, table, picture, button, link, colour } = k;
    const head = table(`<tr><td>${text('Tallow & Plank', { role: 'display', size: 22, line: 28 })}</td><td align="right">${text(`Order ${order.ref}`, { size: 14, ink: 'soft', align: 'right' })}</td></tr>`);
    const track = table(`<tr>${steps.map((s) => `<td width="33%" valign="top" style="padding-right:6px">${table(`<tr><td height="8" class="bg-${s.done ? 'tomato' : 'line'}" bgcolor="${colour(s.done ? 'tomato' : 'line')}" style="height:8px;font-size:0;line-height:0;border-radius:4px;background-color:${colour(s.done ? 'tomato' : 'line')}">&nbsp;</td></tr>`)}${text(s.when, { role: 'display', size: 22, line: 26, m: '10px 0 0' })}${text(`${s.what}${s.done ? ', done' : ''}`, { size: 14, line: 19, ink: 'soft' })}</td>`).join('')}</tr>`);
    const line = `border-top:1px solid ${colour('line')}`;
    const rows = items.map((i) => `<tr><td class="thumb edge-line" width="132" valign="top" style="padding:16px 0;${line}">${picture(`pictures/tallow/${i.file}.jpg`, i.alt, { width: 116, bg: 'sage', radius: 8, size: 13 })}</td><td valign="top" class="edge-line" style="padding:16px 12px 16px 0;${line}">${text(i.name, { role: 'display', size: 20, line: 24 })}${text(i.detail, { size: 15, line: 21, m: '4px 0 0' })}${text(i.size, { size: 13, line: 19, ink: 'soft' })}</td><td valign="top" align="right" class="edge-line" style="padding:16px 0;${line}">${text(pounds(i.price), { size: 17, line: 24, align: 'right', weight: 700 })}</td></tr>`).join('');
    const sum = (a, b, big) => `<tr><td colspan="2" class="edge-line" style="padding:10px 0;${line}">${text(a, { size: 15, weight: big ? 700 : 400 })}</td><td align="right" class="edge-line" style="padding:10px 0;${line}">${text(b, { role: big ? 'display' : 'body', size: big ? 28 : 15, line: big ? 32 : 22, align: 'right' })}</td></tr>`;
    return [
      band(head, { pad: '20px 40px' }),
      band(picture('pictures/tallow/hero.jpg', 'The oak armchair with tomato cushions beside the oak shelf, on a sage floor marked in chalk squares.', { width: 600, bg: 'sage' }), { bg: 'sage', pad: '0' }),
      band(`${text('Your chair has a start date.', { tag: 'h1', role: 'display', size: 54, line: 56, cls: 'big' })}${text(`Thank you, ${order.name}. We build to order, and the workshop starts yours on ${order.build}. It should reach you in ${order.delivery}.`, { size: 17, line: 27, m: '16px 0 26px' })}${track}`, { pad: '34px 40px 30px' }),
      band(button(`${SITE}/orders/${order.ref}`, 'See your order', { cls: 'btn-wide' }), { pad: '0 40px 30px' }),
      band(table(`${rows}${sum('Delivery, two people, to your room', pounds(delivery))}${sum('Paid by card', pounds(total), true)}`), { pad: '0 40px 30px' }),
      band(picture('pictures/tallow/joint.jpg', 'Close view of the arm: the top of the leg comes through and a wedge holds it.', { width: 600, bg: 'sage' }), { bg: 'sage', pad: '0' }),
      band(`${text('Before it comes: try your door.', { tag: 'h2', role: 'display', size: 30, line: 34 })}${text('The chair arrives in one piece and is 74 cm wide. Measure the narrowest doorway on the way in. If it looks tight, tell us before we start and we will work it out together.', { size: 16, line: 25, m: '10px 0 14px' })}${text(link(`${SITE}/will-it-fit`, 'Check it against your room'), { raw: true })}`, { bg: 'sage', pad: '28px 40px 32px' }),
      band(`${text(`You can cancel free until we start building on ${order.build}. Returns for 30 days after delivery. Reply to this email to reach a person at workshop@example.com, weekdays 9 to 5.`, { size: 13, line: 20, ink: 'soft' })}${text(`Tallow & Plank is an invented shop. Every name, date and price here is sample data. 12 Example Yard, Sampletown. ${link(`${SITE}/privacy`, 'Privacy', { ink: 'soft', size: 13 })}`.replace('Tallow & Plank', 'Tallow &amp; Plank'), { size: 13, line: 20, ink: 'soft', raw: true, m: '10px 0 0' })}`, { pad: '26px 40px 30px' }),
    ];
  },
  plain: [
    'Tallow & Plank',
    `Order ${order.ref}: your chair has a start date.`,
    `Thank you, ${order.name}. We build to order, and the workshop starts yours on ${order.build}. It should reach you in ${order.delivery}.`,
    steps.map((s) => `${s.when}: ${s.what}${s.done ? ' (done)' : ''}`).join('\n'),
    { label: 'See your order', href: `${SITE}/orders/${order.ref}` },
    'Your order',
    [...items.map((i) => `${i.name}, ${i.detail}: ${pounds(i.price)}\n  ${i.size}`), `Delivery, two people, to your room: ${pounds(delivery)}`, `Paid by card: ${pounds(total)}`].join('\n'),
    'Before it comes: try your door',
    'The chair arrives in one piece and is 74 cm wide. Measure the narrowest doorway on the way in. If it looks tight, tell us before we start and we will work it out together.',
    { label: 'Check it against your room', href: `${SITE}/will-it-fit` },
    `You can cancel free until we start building on ${order.build}. Returns for 30 days after delivery. Reply to this email to reach a person at workshop@example.com, weekdays 9 to 5.`,
    'Tallow & Plank is an invented shop. Every name, date and price here is sample data. 12 Example Yard, Sampletown.',
    { label: 'Privacy', href: `${SITE}/privacy` },
  ],
};
