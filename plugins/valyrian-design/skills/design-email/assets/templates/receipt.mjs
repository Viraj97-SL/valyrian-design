// A restaurant's receipt. No pictures, and it prints on one page. Sample data.
const SITE = 'https://example.com/lowember';
const visit = { ref: 'LW-0912', date: 'Friday 5 February 2027', table: 'Table 4, for two', paid: 'Visa ending 0000, 22:51' };
// Prices in pence, so that the sum is exact.
const items = [
  [1, 'Sourdough and cultured butter', 550], [1, 'Ember leeks, brown butter, hazelnut', 900], [1, 'Hake on the bone, burnt lemon', 2300],
  [1, 'Celeriac baked in ash, walnut, sage', 1600], [1, 'Potatoes in dripping', 600], [2, 'Burnt orange tart', 850], [1, 'House red, carafe', 2400],
];
const total = items.reduce((sum, [n, , each]) => sum + n * each, 0);
const vat = Math.round(total / 6); // 20% VAT inside the price is one sixth of it
const pounds = (p) => `£${(p / 100).toFixed(2)}`;

export default {
  id: 'receipt',
  kind: 'transactional',
  brand: 'Lowember',
  printable: true,
  from: 'Lowember <table@example.com>',
  replyTo: 'table@example.com',
  subject: `Your receipt from Lowember, ${pounds(total)}`,
  preheader: `${visit.date}. ${visit.table}. VAT included.`,
  theme: {
    radius: 3,
    phoneBig: 34,
    light: { page: '#ded2bb', paper: '#fbf6ea', ink: '#231710', soft: '#57463a', rust: '#8a3512', line: '#d8ccb2' },
    dark: { page: '#0c0806', paper: '#1b110b', ink: '#f3e9d7', soft: '#bfb09b', rust: '#f29a55', line: '#44301f' },
    type: {
      display: { web: 'Young Serif', stack: "Georgia,'Times New Roman',serif" },
      body: { web: 'Karla', stack: "'Helvetica Neue',Helvetica,Arial,sans-serif" },
    },
    faces: [
      { family: 'Young Serif', file: 'youngserif.woff2' },
      { family: 'Karla', file: 'karla.woff2', weight: '300 800' },
    ],
  },
  rows: (k) => {
    const { text, band, table, link, colour } = k;
    const rule = `border-top:1px solid ${colour('line')}`;
    const row = (a, b, { strong, big } = {}) => `<tr><td class="edge-line" style="padding:8px 0;${rule}">${text(a, { size: 15, line: 21, weight: strong ? 700 : 400 })}</td><td align="right" valign="top" width="96" class="edge-line" style="padding:8px 0;${rule}">${text(b, { role: big ? 'display' : 'body', size: big ? 26 : 15, line: big ? 30 : 21, align: 'right' })}</td></tr>`;
    return [
      band(`${text('Lowember', { role: 'display', size: 22, line: 28, ink: 'rust' })}${text('14 Kiln Yard, Sample Town ZZ1 4QF', { size: 13, line: 19, ink: 'soft' })}`, { pad: '28px 40px 0' }),
      band(`${text('Your receipt', { tag: 'h1', role: 'display', size: 38, line: 42, cls: 'big' })}${text(`${visit.date}\n${visit.table}\nReceipt ${visit.ref}`.replace(/\n/g, '<br>'), { size: 15, line: 23, m: '10px 0 0', raw: true })}`, { pad: '20px 40px 20px' }),
      band(table(`${items.map(([n, what, each]) => row(n > 1 ? `${what}, ${n} at ${pounds(each)}` : what, pounds(n * each))).join('')}${row('Total', pounds(total), { strong: true, big: true })}${row('VAT at 20%, already in the total', pounds(vat))}${row(`Paid by ${visit.paid}`, pounds(total))}`), { pad: '0 40px 22px' }),
      band(`${text('Something wrong with the bill? Reply to this email: a person at table@example.com reads it.', { size: 15, line: 23 })}${text(link(`${SITE}/receipts/${visit.ref}`, 'This receipt on the web', { ink: 'rust' }), { raw: true, m: '10px 0 0', cls: 'noprint' })}`, { pad: '0 40px 22px' }),
      band(text('Lowember is an invented restaurant. Every dish, price and number here is sample data.', { size: 13, line: 20, ink: 'soft' }), { pad: '0 40px 28px' }),
    ];
  },
  plain: [
    'Lowember\n14 Kiln Yard, Sample Town ZZ1 4QF',
    'Your receipt',
    `${visit.date}\n${visit.table}\nReceipt ${visit.ref}`,
    items.map(([n, what, each]) => `${n} x ${what}: ${pounds(n * each)}`).join('\n'),
    `Total: ${pounds(total)}\nVAT at 20%, already in the total: ${pounds(vat)}\nPaid by ${visit.paid}: ${pounds(total)}`,
    'Something wrong with the bill? Reply to this email: a person at table@example.com reads it.',
    { label: 'This receipt on the web', href: `${SITE}/receipts/${visit.ref}` },
    'Lowember is an invented restaurant. Every dish, price and number here is sample data.',
  ],
};
