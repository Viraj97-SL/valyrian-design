// A small festival invites ticket holders to a preview evening. A ticket made of table cells,
// two reply buttons and a calendar file. Sample data.
const SITE = 'https://example.com/saltmarsh';

const guest = 'Robin';
const evening = [
  ['18:00', 'Walk the boardwalks before the fences come down'],
  ['19:30', 'Soup by the Sluice, in an enamel mug you keep'],
  ['20:45', 'High tide: watch it take the sand path'],
  ['21:30', 'Last shuttle to the station. It does not wait'],
];

export default {
  id: 'invitation',
  kind: 'marketing',
  brand: 'Saltmarsh Noise',
  subject: 'You are invited: see the marsh before the gates open',
  from: 'Saltmarsh Noise <hello@example.com>',
  replyTo: 'hello@example.com',
  unsubscribe: `${SITE}/unsubscribe`,
  preheader: 'Saturday 10 July, 18:00. Soup, boardwalks and the evening tide, for two.',
  theme: {
    radius: 4,
    phoneBig: 40,
    light: { page: '#160830', violet: '#2b0f54', ink: '#fff4e0', soft: '#d6c8ee', lime: '#b6ff3b', limeInk: '#1c0a38', ticket: '#fff4e0', ticketInk: '#2b0f54', ticketHot: '#a5105c', pink: '#ff6fb9', paper: '#2b0f54', line: '#5a3d8a' },
    dark: { page: '#0c0419', violet: '#1d0a3a', ink: '#fff4e0', soft: '#cdbde8', lime: '#b6ff3b', limeInk: '#1c0a38', ticket: '#f3e6cc', ticketInk: '#2b0f54', ticketHot: '#980d54', pink: '#ff6fb9', paper: '#1d0a3a', line: '#4b3178' },
    type: {
      display: { web: 'Anybody', stack: "'Arial Black','Arial Bold',Arial,sans-serif", weight: 800 },
      body: { web: 'Chivo', stack: 'Helvetica,Arial,sans-serif' },
    },
    faces: [
      { family: 'Anybody', file: 'anybody.woff2', weight: '100 900' },
      { family: 'Chivo', file: 'chivo.woff2', weight: '100 900' },
    ],
  },
  calendar: {
    file: 'saltmarsh-preview.ics', uid: 'preview-2027@example.com', stamp: '20270601T090000Z',
    start: '20270710T180000', end: '20270710T213000',
    title: 'Saltmarsh Noise preview evening', where: 'The marsh boardwalk gate',
    details: 'Admits two. Free shuttle from the station. Bring boots. Sample event.',
  },
  rows: (k) => {
    const { text, band, table, picture, button, link, colour } = k;
    const stub = (label, value) => `${text(label, { size: 15, line: 20, ink: 'ticketHot', weight: 700 })}${text(value, { role: 'display', size: 28, line: 32, ink: 'ticketInk', m: '2px 0 0' })}`;
    const ticket = table(`<tr><td class="bg-ticket stack tkt-a" bgcolor="${colour('ticket')}" width="68%" valign="top" style="background-color:${colour('ticket')};padding:24px 26px;border-radius:14px 0 0 14px">${stub('Preview evening', 'Saturday 10 July')}${text('18:00 to 21:30, at the boardwalk gate', { size: 15, ink: 'ticketInk', m: '8px 0 0' })}</td><td class="bg-ticket stack tkt-b edge-violet" bgcolor="${colour('ticket')}" width="32%" valign="middle" style="background-color:${colour('ticket')};padding:24px 22px;border-left:3px dashed ${colour('violet')};border-radius:0 14px 14px 0">${stub('Admits', 'Two')}${text('No charge', { size: 15, ink: 'ticketInk', m: '8px 0 0' })}</td></tr>`);
    const programme = table(evening.map(([time, what]) => `<tr><td width="92" valign="top" class="edge-line" style="padding:14px 0;border-top:1px solid ${colour('line')}">${text(time, { role: 'display', size: 20, line: 24, ink: 'lime' })}</td><td valign="top" class="edge-line" style="padding:14px 0;border-top:1px solid ${colour('line')}">${text(what, { size: 16, line: 24 })}</td></tr>`).join(''));
    return [
      band(text('Saltmarsh Noise', { role: 'display', size: 22, line: 28, align: 'center' }), { bg: 'violet', pad: '20px 40px', align: 'center' }),
      band(picture('pictures/saltmarsh/stage.jpg', 'A painted festival stage on stilts over the marsh at dusk, strung with lights.', { width: 600, bg: 'violet' }), { bg: 'violet', pad: '0' }),
      band(`${text('Come early. Watch the tide come in.', { tag: 'h1', role: 'display', size: 46, line: 50, align: 'center', cls: 'big' })}${text(`${guest}, you booked before April, so the marsh is yours for one evening before anyone else arrives. Bring someone.`, { size: 17, line: 27, align: 'center', m: '16px 0 0' })}`, { bg: 'violet', pad: '34px 40px 28px', align: 'center' }),
      band(ticket, { bg: 'violet', pad: '0 24px 28px' }),
      band(`${button(`${SITE}/reply/yes`, 'We are coming', { fill: 'lime', ink: 'limeInk', align: 'center', cls: 'btn-wide' })}`, { bg: 'violet', pad: '0 40px 12px', align: 'center' }),
      band(`${button(`${SITE}/reply/no`, 'Not this time', { fill: 'violet', ink: 'ink', edge: 'ink', align: 'center', cls: 'btn-wide' })}`, { bg: 'violet', pad: '0 40px 14px', align: 'center' }),
      band(text(`Reply by 30 June. Questions go to a person at hello@example.com. ${link(`${SITE}/saltmarsh-preview.ics`, 'Add it to your calendar', { ink: 'ink', size: 14 })}`, { size: 14, ink: 'soft', align: 'center', raw: true }), { bg: 'violet', pad: '0 40px 30px', align: 'center' }),
      band(picture('pictures/saltmarsh/bunting.png', 'Cloth flags on a line', { width: 600, bg: 'violet', ink: 'soft', size: 16 }), { bg: 'violet', pad: '0' }),
      band(`${text('The evening', { tag: 'h2', role: 'display', size: 30, line: 34, m: '0 0 14px' })}${programme}`, { bg: 'violet', pad: '20px 40px 30px' }),
      band(picture('pictures/saltmarsh/mugs.jpg', 'Enamel mugs of soup on a pink painted table, beside a woven Saltmarsh Noise wristband.', { width: 600, bg: 'violet' }), { bg: 'violet', pad: '0' }),
      band(`${text('Wear boots. The edges are mud even in dry weather. The free shuttle leaves the station every 20 minutes, and there is no car park.', { size: 16, line: 25 })}${text(link(`${SITE}/access`, 'Access and getting there', { ink: 'lime', size: 16 }), { raw: true, m: '14px 0 0' })}`, { bg: 'violet', pad: '28px 40px 32px' }),
      band(`${text(`You are getting this because you bought a ticket and said yes to news. ${link(`${SITE}/unsubscribe`, 'Unsubscribe', { ink: 'soft', size: 13 })} or ${link(`${SITE}/privacy`, 'read how we use your details', { ink: 'soft', size: 13 })}.`, { size: 13, line: 20, ink: 'soft', align: 'center', raw: true })}${text('Saltmarsh Noise is an invented festival, 1 Sample Wharf, Anytown. Every name, date and time here is sample data.', { size: 13, line: 20, ink: 'soft', align: 'center', m: '10px 0 0' })}`, { bg: 'page', pad: '26px 40px 32px', align: 'center' }),
    ];
  },
  plain: [
    'Saltmarsh Noise',
    'Come early. Watch the tide come in.',
    `${guest}, you booked before April, so the marsh is yours for one evening before anyone else arrives. Bring someone.`,
    'Preview evening: Saturday 10 July, 18:00 to 21:30, at the boardwalk gate.\nAdmits two. No charge. Reply by 30 June. Questions go to a person at hello@example.com.',
    { label: 'We are coming', href: `${SITE}/reply/yes` },
    { label: 'Not this time', href: `${SITE}/reply/no` },
    { label: 'Add it to your calendar', href: `${SITE}/saltmarsh-preview.ics` },
    'The evening',
    evening.map(([time, what]) => `${time}  ${what}`).join('\n'),
    'Wear boots. The edges are mud even in dry weather. The free shuttle leaves the station every 20 minutes, and there is no car park.',
    { label: 'Access and getting there', href: `${SITE}/access` },
    'You are getting this because you bought a ticket and said yes to news.',
    { label: 'Unsubscribe', href: `${SITE}/unsubscribe` },
    { label: 'How we use your details', href: `${SITE}/privacy` },
    'Saltmarsh Noise is an invented festival, 1 Sample Wharf, Anytown. Every name, date and time here is sample data.',
  ],
};
