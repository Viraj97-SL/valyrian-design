// A strength studio sends a one-time code. One task, no pictures. Sample data.
const SITE = 'https://example.com/plumb-iron';
const code = '482915';
const minutes = 10;

export default {
  id: 'sign-in-code',
  kind: 'transactional',
  brand: 'Plumb Iron',
  from: 'Plumb Iron <desk@example.com>',
  replyTo: 'desk@example.com',
  subject: `${code} is your Plumb Iron sign-in code`,
  preheader: `It works once, for ${minutes} minutes. Nobody at the studio will ask you for it.`,
  theme: {
    radius: 0,
    phoneBig: 34,
    light: { page: '#d8d3c9', paper: '#f5f1ea', ink: '#141414', soft: '#4a4a4a', red: '#bd2410', line: '#cfc8bb', box: '#ffffff' },
    dark: { page: '#0b0b0b', paper: '#171717', ink: '#f5f1ea', soft: '#bdb8ae', red: '#ff7a63', line: '#3a3a3a', box: '#242424' },
    type: {
      display: { web: 'Big Shoulders', stack: "'Arial Narrow',Arial,Helvetica,sans-serif", weight: 800 },
      body: { web: 'Archivo', stack: 'Helvetica,Arial,sans-serif' },
    },
    faces: [
      { family: 'Big Shoulders', file: 'bigshoulders.woff2', weight: '100 900' },
      { family: 'Archivo', file: 'archivo.woff2', weight: '100 900' },
    ],
  },
  rows: (k) => {
    const { text, band, table, colour, link } = k;
    // One unbroken run of digits, spaced by CSS only, so that copying it gives just the code.
    const box = table(`<tr><td class="bg-box edge-ink" bgcolor="${colour('box')}" align="center" style="background-color:${colour('box')};border:3px solid ${colour('ink')};padding:22px 8px"><div class="fg-ink" style="font-family:'Courier New',Courier,monospace;font-size:48px;line-height:56px;font-weight:700;letter-spacing:8px;color:${colour('ink')};-webkit-user-select:all;user-select:all">${code}</div></td></tr>`);
    return [
      band(text('Plumb Iron', { role: 'display', size: 24, line: 28, ink: 'red' }), { pad: '28px 40px 0' }),
      band(`${text('Your sign-in code', { tag: 'h1', role: 'display', size: 40, line: 44, cls: 'big' })}${text(`Type it on the page where you asked for it. It works once, for ${minutes} minutes.`, { size: 17, line: 26, m: '10px 0 20px' })}${box}`, { pad: '20px 40px 28px' }),
      band(`${text('If you did not ask for this', { tag: 'h2', size: 17, line: 24, weight: 700 })}${text(`You can ignore it. Nobody can sign in without the code, and we will never ring or write to ask you for it. If codes keep arriving, ${link(`${SITE}/secure`, 'secure your account', { ink: 'ink', size: 15 })} or reply to this email: a person at desk@example.com reads it.`, { size: 15, line: 23, m: '6px 0 0', raw: true })}`, { pad: '0 40px 28px' }),
      band(text('Plumb Iron is an invented studio, Unit 4, Sample Yard, Anytown. This is sample data.', { size: 13, line: 20, ink: 'soft' }), { pad: '0 40px 28px' }),
    ];
  },
  plain: [
    'Plumb Iron',
    'Your sign-in code',
    code,
    `Type it on the page where you asked for it. It works once, for ${minutes} minutes.`,
    'If you did not ask for this',
    'You can ignore it. Nobody can sign in without the code, and we will never ring or write to ask you for it. If codes keep arriving, secure your account or reply to this email: a person at desk@example.com reads it.',
    { label: 'Secure your account', href: `${SITE}/secure` },
    'Plumb Iron is an invented studio, Unit 4, Sample Yard, Anytown. This is sample data.',
  ],
};
