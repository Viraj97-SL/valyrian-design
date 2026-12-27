// A small hotel confirms a booking and attaches the stay as a calendar file. Sample data.
const SITE = 'https://example.com/ninesill';

const stay = {
  guest: 'Alex', ref: 'NS-2741', room: 'Room 7, a tall-window room', from: 'Fri 11 June', to: 'Mon 14 June',
  nights: 3, rate: 190, address: 'Ninesill, 9 Sea Steps, Porto Verin',
};
const total = stay.nights * stay.rate;
const hours = [
  ['dawn', '06:40', 'Sun on the pillow'],
  ['midday', '13:00', 'Cool indoors'],
  ['late', '18:30', 'Gold on the bed'],
  ['lamp', '21:45', 'One lamp'],
];

export default {
  id: 'booking-calendar',
  kind: 'transactional',
  brand: 'Ninesill',
  subject: 'Your room is booked: 11 to 14 June',
  from: 'Ninesill <hello@example.com>',
  replyTo: 'hello@example.com',
  preheader: 'Three nights in a tall-window room. Arrive from 15:00.',
  theme: {
    radius: 2,
    phoneBig: 44,
    light: { page: '#d9d1c2', paper: '#f1ece1', panel: '#e6dfd0', ink: '#231e18', soft: '#564e43', accent: '#8c3b1c', accentInk: '#fff8ee', night: '#173a52', nightInk: '#f4efe4', line: '#c9bfac' },
    dark: { page: '#0d0f14', paper: '#171a22', panel: '#20242e', ink: '#f1e9da', soft: '#c3b9a7', accent: '#f0b375', accentInk: '#1d1206', night: '#0f2638', nightInk: '#f4efe4', line: '#3b3f4a' },
    type: {
      display: { web: 'Instrument Serif', stack: "Georgia,'Times New Roman',serif" },
      body: { web: 'Karla', stack: "'Helvetica Neue',Helvetica,Arial,sans-serif" },
    },
    faces: [
      { family: 'Instrument Serif', file: 'instrumentserif.woff2' },
      { family: 'Instrument Serif', file: 'instrumentserif-italic.woff2', style: 'italic' },
      { family: 'Karla', file: 'karla.woff2', weight: '300 800' },
    ],
  },
  calendar: {
    file: 'ninesill-stay.ics', uid: 'ns-2741@example.com', stamp: '20270302T090000Z',
    start: '20270611', end: '20270614',
    title: 'Ninesill: three nights by the sea', where: stay.address,
    details: `${stay.room}. Arrive from 15:00. Booking ${stay.ref}. Sample booking.`,
  },
  rows: (k) => {
    const { text, band, table, picture, dayNight, button, link } = k;
    const heading = (s) => text(s, { tag: 'h2', role: 'display', size: 28, line: 32 });
    const dates = (when, note, align) => `<td class="fg-ink" width="44%" valign="top" style="text-align:${align}">${text(when, { role: 'display', size: 34, line: 38, align })}${text(note, { size: 14, ink: 'soft', align })}</td>`;
    const money = (a, b, strong) => `<tr><td style="padding:9px 0;border-top:1px solid ${k.colour('line')}" class="edge-line">${text(a, { size: 15, weight: strong ? 700 : 400 })}</td><td align="right" style="padding:9px 0;border-top:1px solid ${k.colour('line')}" class="edge-line">${text(b, { size: strong ? 18 : 15, weight: strong ? 700 : 400, align: 'right' })}</td></tr>`;
    return [
      band(text('Ninesill', { role: 'display', size: 34, line: 40, align: 'center', italic: true }), { pad: '22px 40px 16px', align: 'center' }),
      band(dayNight('pictures/ninesill/room-day.jpg', 'pictures/ninesill/room-night.jpg', 'A warm limewashed room with a bed and a wide arched window open to the sea.', { width: 600 }), { pad: '0' }),
      band(`${text('The sill is yours.', { tag: 'h1', role: 'display', size: 56, line: 58, cls: 'big' })}${text(`Hello ${stay.guest}, we have booked ${stay.room}, for ${stay.nights} nights. Your booking number is ${stay.ref}.`, { size: 17, line: 27, m: '14px 0 0' })}`, { pad: '34px 40px 26px' }),
      band(table(`<tr>${dates(stay.from, 'Arrive from 15:00', 'left')}<td width="12%" align="center" valign="middle">${text('→', { size: 24, ink: 'accent', align: 'center' })}</td>${dates(stay.to, 'Leave by 11:00', 'right')}</tr>`), { bg: 'panel', pad: '24px 40px' }),
      band(`${button(`${SITE}/ninesill-stay.ics`, 'Add to calendar', { cls: 'btn-wide', align: 'left' })}`, { pad: '28px 40px 0' }),
      band(text('The file is also attached: ninesill-stay.ics', { size: 14, ink: 'soft' }), { pad: '10px 40px 30px' }),
      band(`${text('One day in your room', { tag: 'h2', role: 'display', size: 30, line: 34, ink: 'nightInk', m: '0 0 18px' })}${table(`<tr>${hours.map(([file, time, note], i) => `<td width="25%" valign="top" style="padding:0 ${(3 - i) * 2}px 0 ${i * 2}px">${picture(`pictures/ninesill/hour-${file}.jpg`, `The room at ${time}`, { width: 124, bg: 'night', ink: 'nightInk', size: 12 })}${text(time, { role: 'display', size: 24, line: 28, ink: 'nightInk', m: '8px 0 0' })}${text(note, { size: 13, line: 17, ink: 'nightInk' })}</td>`).join('')}</tr>`)}`, { bg: 'night', pad: '28px 40px 30px' }),
      band(`${heading('The bill')}${table(`${money(`${stay.nights} nights at €${stay.rate}`, `€${total}`)}${money('Breakfast, 8 to 10.30', 'Included')}${money('Paid today', '€0')}${money('To pay at the house', `€${total}`, true)}`, { css: 'margin-top:8px' })}`, { pad: '30px 40px 26px' }),
      band(`${heading('Getting here')}${text(stay.address, { size: 17, line: 25, weight: 700, m: '8px 0 4px' })}${text('By bus, stop at Harbour Square, then five minutes on foot, including 40 steps. With heavy bags, tell us your arrival time and we will meet you there.', { size: 15, line: 23 })}${text(link(`${SITE}/getting-here`, 'Directions and step-free access', { ink: 'accent' }), { raw: true, m: '12px 0 0' })}`, { pad: '0 40px 32px' }),
      band(`${text('To change or cancel, reply to this email: a person at hello@example.com reads it. You are getting it because a room was booked with this address.', { size: 13, line: 20, ink: 'soft' })}${text(`Ninesill is an invented hotel. Every name, date and price here is sample data. ${link(`${SITE}/privacy`, 'Privacy', { ink: 'soft', size: 13 })}`, { size: 13, line: 20, ink: 'soft', raw: true, m: '10px 0 0' })}`, { bg: 'panel', pad: '24px 40px 28px' }),
    ];
  },
  plain: [
    'Ninesill',
    'The sill is yours.',
    `Hello ${stay.guest}, we have booked ${stay.room}, for ${stay.nights} nights. Your booking number is ${stay.ref}.`,
    `Arrive: ${stay.from}, from 15:00\nLeave:  ${stay.to}, by 11:00`,
    { label: 'Add to calendar (the file is also attached)', href: `${SITE}/ninesill-stay.ics` },
    'One day in your room',
    hours.map(([, time, note]) => `${time}  ${note}`).join('\n'),
    'The bill',
    `${stay.nights} nights at €${stay.rate}: €${total}\nBreakfast, 8 to 10.30: included\nPaid today: €0\nTo pay at the house: €${total}`,
    'Getting here',
    `${stay.address}. By bus, stop at Harbour Square, then five minutes on foot, including 40 steps. With heavy bags, tell us your arrival time and we will meet you there.`,
    { label: 'Directions and step-free access', href: `${SITE}/getting-here` },
    'To change or cancel, reply to this email: a person at hello@example.com reads it. You are getting it because a room was booked with this address.',
    'Ninesill is an invented hotel. Every name, date and price here is sample data.',
    { label: 'Privacy', href: `${SITE}/privacy` },
  ],
};
