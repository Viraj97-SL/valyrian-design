// A festival's ticket account says the password was changed. One task, no pictures. Sample data.
const SITE = 'https://example.com/saltmarsh';
const change = { when: '3 June 2027 at 14:12', device: 'A phone, in its browser', place: 'Near Anytown (a guess from the network)' };

export default {
  id: 'password-changed',
  kind: 'transactional',
  brand: 'Saltmarsh Noise',
  from: 'Saltmarsh Noise <hello@example.com>',
  replyTo: 'hello@example.com',
  subject: 'Your Saltmarsh Noise password was changed',
  preheader: 'If this was you, there is nothing to do. If not, lock the account now.',
  theme: {
    radius: 4,
    phoneBig: 30,
    light: { page: '#e4ddf0', paper: '#ffffff', ink: '#2b0f54', soft: '#584678', line: '#ddd3ee', accent: '#2b0f54', accentInk: '#fff4e0' },
    dark: { page: '#0c0419', paper: '#1d0a3a', ink: '#fff4e0', soft: '#cdbde8', line: '#4b3178', accent: '#b6ff3b', accentInk: '#1c0a38' },
    type: {
      display: { web: 'Anybody', stack: 'Helvetica,Arial,sans-serif', weight: 800 },
      body: { web: 'Chivo', stack: 'Helvetica,Arial,sans-serif' },
    },
    faces: [
      { family: 'Anybody', file: 'anybody.woff2', weight: '100 900' },
      { family: 'Chivo', file: 'chivo.woff2', weight: '100 900' },
    ],
  },
  rows: (k) => {
    const { text, band, table, button, colour } = k;
    const facts = table([['When', change.when], ['With', change.device], ['Where', change.place]].map(([a, b]) => `<tr><td width="80" valign="top" class="edge-line" style="padding:10px 0;border-top:1px solid ${colour('line')}">${text(a, { size: 15, ink: 'soft' })}</td><td class="edge-line" style="padding:10px 0;border-top:1px solid ${colour('line')}">${text(b, { size: 15 })}</td></tr>`).join(''));
    return [
      band(text('Saltmarsh Noise', { role: 'display', size: 18, line: 24 }), { pad: '28px 40px 0' }),
      band(`${text('Your password was changed', { tag: 'h1', role: 'display', size: 32, line: 37, cls: 'big' })}${text('If you did this, there is nothing more to do.', { size: 17, line: 26, m: '10px 0 20px' })}${facts}`, { pad: '18px 40px 24px' }),
      band(`${text('If this was not you', { tag: 'h2', size: 17, line: 24, weight: 700 })}${text('Lock the account. That signs out every device and sends you a new link. Your tickets stay yours. Then change the password anywhere else you used it.', { size: 15, line: 23, m: '6px 0 16px' })}${button(`${SITE}/lock`, 'This was not me', { cls: 'btn-wide' })}`, { pad: '0 40px 28px' }),
      band(text('We never put a password in an email. Reply to reach a person at hello@example.com. Saltmarsh Noise is an invented festival, 1 Sample Wharf, Anytown, and this is sample data.', { size: 13, line: 20, ink: 'soft' }), { pad: '0 40px 28px' }),
    ];
  },
  plain: [
    'Saltmarsh Noise',
    'Your password was changed',
    'If you did this, there is nothing more to do.',
    `When: ${change.when}\nWith: ${change.device}\nWhere: ${change.place}`,
    'If this was not you',
    'Lock the account. That signs out every device and sends you a new link. Your tickets stay yours. Then change the password anywhere else you used it.',
    { label: 'This was not me', href: `${SITE}/lock` },
    'We never put a password in an email. Reply to reach a person at hello@example.com. Saltmarsh Noise is an invented festival, 1 Sample Wharf, Anytown, and this is sample data.',
  ],
};
