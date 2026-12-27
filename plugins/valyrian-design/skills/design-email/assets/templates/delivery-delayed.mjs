// A furniture shop owns up to a late delivery and offers two ways forward. Sample data.
const SITE = 'https://example.com/tallow-and-plank';
const order = { ref: 'TP-1048', name: 'Sam', was: 'the week of 29 March', now: 'the week of 12 April', paid: '£1,105' };

export default {
  id: 'delivery-delayed',
  kind: 'transactional',
  brand: 'Tallow & Plank',
  from: 'Tallow & Plank <workshop@example.com>',
  replyTo: 'workshop@example.com',
  subject: `Order ${order.ref} will be two weeks late`,
  preheader: `New delivery: ${order.now}. Keep it, or cancel for a full refund.`,
  theme: {
    radius: 40,
    phoneBig: 32,
    light: { page: '#c3d0c7', paper: '#f4f6f2', sage: '#dce5df', ink: '#16302a', soft: '#44584f', accent: '#1f3d32', accentInk: '#f4f6f2', line: '#c5d1c8' },
    dark: { page: '#0a1411', paper: '#12221d', sage: '#1a3029', ink: '#eef3ee', soft: '#b4c4ba', accent: '#dce5df', accentInk: '#16302a', line: '#31493f' },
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
    const { text, band, table, picture, button, link } = k;
    const item = table(`<tr><td class="thumb" width="100" valign="top">${picture('pictures/tallow/chair.jpg', 'Oak armchair', { width: 84, bg: 'sage', radius: 8, size: 13 })}</td><td valign="middle">${text('Wedge armchair and wedged shelf', { size: 15, line: 21, weight: 700 })}${text(`Order ${order.ref}, ${order.paid} paid`, { size: 15, line: 21, ink: 'soft' })}</td></tr>`);
    return [
      band(text('Tallow & Plank', { role: 'display', size: 20, line: 26 }), { pad: '28px 40px 0' }),
      band(`${text('Your delivery is two weeks late', { tag: 'h1', role: 'display', size: 36, line: 40, cls: 'big' })}${text(`Sorry, ${order.name}. The oak for your chair reached us too damp to join. If we built with it now, the wedges would work loose as it dried.`, { size: 16, line: 25, m: '12px 0 0' })}`, { pad: '20px 40px 22px' }),
      band(`${text('New delivery', { size: 15, line: 21, ink: 'soft' })}${text(order.now.replace(/^t/, 'T'), { role: 'display', size: 30, line: 36 })}${text(`It was ${order.was}.`, { size: 15, line: 21, ink: 'soft' })}`, { bg: 'sage', pad: '20px 40px' }),
      band(item, { pad: '22px 40px' }),
      band(`${text('Happy to wait? Do nothing: we will write again to agree a day.', { size: 16, line: 25, m: '0 0 16px' })}${button(`${SITE}/orders/${order.ref}/cancel`, `Cancel and refund ${order.paid}`, { fill: 'paper', ink: 'ink', edge: 'ink', cls: 'btn-wide' })}`, { pad: '0 40px 24px' }),
      band(`${text(`Questions? Reply and a person at workshop@example.com will answer, weekdays 9 to 5. ${link(`${SITE}/orders/${order.ref}`, 'See your order', { size: 15 })}`, { size: 15, line: 23, raw: true })}${text('Tallow &amp; Plank is an invented shop, 12 Example Yard, Sampletown. This is sample data.', { size: 13, line: 20, ink: 'soft', m: '14px 0 0', raw: true })}`, { pad: '0 40px 28px' }),
    ];
  },
  plain: [
    'Tallow & Plank',
    'Your delivery is two weeks late',
    `Sorry, ${order.name}. The oak for your chair reached us too damp to join. If we built with it now, the wedges would work loose as it dried.`,
    `New delivery: ${order.now}. It was ${order.was}.`,
    `Wedge armchair and wedged shelf. Order ${order.ref}, ${order.paid} paid.`,
    'Happy to wait? Do nothing: we will write again to agree a day.',
    { label: `Cancel and refund ${order.paid}`, href: `${SITE}/orders/${order.ref}/cancel` },
    'Questions? Reply and a person at workshop@example.com will answer, weekdays 9 to 5.',
    { label: 'See your order', href: `${SITE}/orders/${order.ref}` },
    'Tallow & Plank is an invented shop, 12 Example Yard, Sampletown. This is sample data.',
  ],
};
