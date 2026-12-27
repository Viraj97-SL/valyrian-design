// A watchmaker's monthly letter: words first, two pictures further down. Sample data.
const SITE = 'https://example.com/penhallow';

const stories = [
  { file: 'balance', alt: 'The balance wheel and blue hairspring among the finished plates.', title: 'Two weeks on the bench', body: 'Each watch is set and set again for a fortnight before it leaves. The balance swings five times a second, so a small error adds up fast. We would sooner be late than send one that gains.', link: ['How the balance keeps time', 'balance'] },
  { file: 'strap', alt: 'A tan leather strap with pale saddle stitching.', title: 'When a strap wears out', body: 'It will, long before the watch does. A new one is £110 and fits without tools. Send us a photograph of the old one if you are not sure of the colour.', link: ['Order a strap', 'straps'] },
];

export default {
  id: 'newsletter',
  kind: 'marketing',
  brand: 'Penhallow',
  from: 'Penhallow <workshop@example.com>',
  replyTo: 'workshop@example.com',
  unsubscribe: `${SITE}/unsubscribe`,
  subject: 'From the bench: regulating, straps and an open Saturday',
  preheader: 'The workshop is open on Saturday 6 March, ten until one.',
  theme: {
    radius: 3,
    phoneBig: 34,
    light: { page: '#d9d2c6', paper: '#f1ece3', ink: '#1c2529', soft: '#414b4f', accent: '#8a2c0c', accentInk: '#fdf6ee', line: '#cfc6b6' },
    dark: { page: '#0e1214', paper: '#182023', ink: '#ece7de', soft: '#b6bcbd', accent: '#f08a63', accentInk: '#22100a', line: '#38454a' },
    type: {
      display: { web: 'Young Serif', stack: "Georgia,'Times New Roman',serif" },
      body: { web: 'Instrument Sans', stack: "'Helvetica Neue',Helvetica,Arial,sans-serif" },
    },
    faces: [
      { family: 'Young Serif', file: 'youngserif.woff2' },
      { family: 'Instrument Sans', file: 'instrumentsans.woff2', weight: '400 700' },
    ],
  },
  rows: (k) => {
    const { text, band, picture, link, colour, table } = k;
    return [
      band(text('Penhallow', { role: 'display', size: 22, line: 28 }), { pad: '28px 40px 0' }),
      band(`${text('From the bench', { tag: 'h1', role: 'display', size: 40, line: 46, cls: 'big' })}${text('A short letter once a month from the room above the harbour. This one is about patience, leather and a date for your diary.', { size: 17, line: 27, m: '12px 0 0' })}`, { pad: '20px 40px 28px' }),
      ...stories.map((s) => band(`${picture(`pictures/penhallow/${s.file}.jpg`, s.alt, { width: 520, bg: 'line', radius: 3, size: 20 })}${text(s.title, { tag: 'h2', role: 'display', size: 24, line: 30, m: '18px 0 0' })}${text(s.body, { size: 16, line: 25, m: '8px 0 10px' })}${text(link(`${SITE}/${s.link[1]}`, s.link[0], { ink: 'accent' }), { raw: true })}`, { pad: '0 40px 30px' })),
      band(table(`<tr><td class="edge-line" style="border-top:1px solid ${colour('line')};padding-top:22px">${text('Open Saturday, 6 March', { tag: 'h2', role: 'display', size: 24, line: 30 })}${text(`Ten until one, 2 Chandlery Steps, up the stairs above the harbour. No need to book. ${link(`${SITE}/visit`, 'Finding us', { ink: 'accent', size: 16 })}`, { size: 16, line: 25, m: '8px 0 0', raw: true })}</td></tr>`), { pad: '0 40px 30px' }),
      band(`${text(`You asked for this letter when you joined the waiting list. ${link(`${SITE}/unsubscribe`, 'Unsubscribe', { ink: 'soft', size: 13 })}, or reply to reach a person at workshop@example.com.`, { size: 13, line: 20, ink: 'soft', raw: true })}${text('Penhallow is an invented watchmaker, 2 Chandlery Steps, Sampletown. Every price and date here is sample data.', { size: 13, line: 20, ink: 'soft', m: '10px 0 0' })}`, { pad: '0 40px 30px' }),
    ];
  },
  plain: [
    'Penhallow',
    'From the bench',
    'A short letter once a month from the room above the harbour. This one is about patience, leather and a date for your diary.',
    ...stories.flatMap((s) => [s.title, s.body, { label: s.link[0], href: `${SITE}/${s.link[1]}` }]),
    'Open Saturday, 6 March',
    'Ten until one, 2 Chandlery Steps, up the stairs above the harbour. No need to book.',
    { label: 'Finding us', href: `${SITE}/visit` },
    'You asked for this letter when you joined the waiting list. Reply to reach a person at workshop@example.com.',
    { label: 'Unsubscribe', href: `${SITE}/unsubscribe` },
    'Penhallow is an invented watchmaker, 2 Chandlery Steps, Sampletown. Every price and date here is sample data.',
  ],
};
