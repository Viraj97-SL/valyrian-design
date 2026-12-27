// Turns one email source into HTML, plain text and, where there is one, a calendar file.
// No dependencies. Everything that must look right is written inline; the <style> block only
// adds web fonts, the phone layout and the dark colours, which some mail programs drop.

export const WIDTH = 600;

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Helpers bound to one email: its theme, its asset address. */
export function kit(email, assets) {
  const t = email.theme;
  const colour = (name) => {
    if (!t.light[name]) throw new Error(`${email.id}: no colour called ${name}`);
    return t.light[name];
  };
  const stack = (role) => t.type[role].stack;
  const style = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${kebab(k)}:${v}`).join(';');
  const src = (file) => `${assets}${file}`;

  /** A paragraph or heading. role: display or body. */
  function text(value, { tag = 'p', role = 'body', size = 16, line, ink = 'ink', weight, align = 'left', m = '0', cls = '', italic, raw } = {}) {
    return `<${tag} class="${[`fg-${ink}`, `f-${role}`, cls].filter(Boolean).join(' ')}" style="${style({
      margin: m, fontFamily: stack(role), fontSize: `${size}px`, lineHeight: `${line ?? Math.round(size * 1.5)}px`, msoLineHeightRule: 'exactly',
      color: colour(ink), fontWeight: weight ?? t.type[role].weight ?? 400, fontStyle: italic ? 'italic' : undefined,
      textAlign: align,
    })}">${raw ? value : esc(value)}</${tag}>`;
  }

  const link = (href, label, { ink = 'ink', size = 15 } = {}) =>
    `<a href="${esc(href)}" class="fg-${ink}" style="color:${colour(ink)};font-size:${size}px;text-decoration:underline">${esc(label)}</a>`;

  /** A table that only lays things out, so screen readers do not count its cells. */
  const table = (inner, { width = '100%', attrs = '', css = '' } = {}) =>
    `<table role="presentation" width="${width}" cellpadding="0" cellspacing="0" border="0"${attrs ? ` ${attrs}` : ''} style="border-collapse:separate;${css}">${inner}</table>`;

  /** One band of the email: a full-width row with its own ground. */
  function band(inner, { bg = 'paper', pad = '32px 40px', align = 'left', cls = '', css = '' } = {}) {
    // A band with no padding at the sides holds an edge-to-edge picture, so the phone rule must not add any.
    const sides = pad.split(' ')[1] ?? pad.split(' ')[0];
    return `<tr><td class="bg-${bg}${sides === '0' ? '' : ' pad'} ${cls}" bgcolor="${colour(bg)}" align="${align}" style="background-color:${colour(bg)};padding:${pad};text-align:${align};${css}">${inner}</td></tr>`;
  }

  /**
   * A picture. `width` is the size on screen; files are about twice that. No height is set, so with
   * pictures off the space closes to the alt text. A wide picture's alt text is set as a caption.
   */
  function picture(file, alt, { width = WIDTH, bg = 'paper', ink = 'ink', cls = '', radius = 0, size, extra = '' }) {
    const caption = width >= 400;
    const px = size ?? (caption ? 28 : 14);
    return `<img src="${esc(src(file))}" alt="${esc(alt)}" width="${width}" class="fluid fg-${ink} bg-${bg} ${cls}" style="display:block;border:0;outline:none;width:100%;max-width:${width}px;height:auto;background-color:${colour(bg)};color:${colour(ink)};font-family:${stack(caption ? 'display' : 'body')};font-size:${px}px;line-height:${Math.round(px * 1.3)}px;text-align:center;border-radius:${radius}px;${extra}">`;
  }

  /** Light picture, swapped for a night one where the mail program follows dark mode. */
  function dayNight(day, night, alt, opts) {
    return `${picture(day, alt, { ...opts, cls: 'day' })}<!--[if !mso]><!-->${picture(night, alt, { ...opts, cls: 'night', extra: 'display:none;max-height:0;overflow:hidden;mso-hide:all' })}<!--<![endif]-->`;
  }

  /** A button that is a coloured table cell, so it stays a button with pictures off and in Word. */
  function button(href, label, { fill = 'accent', ink = 'accentInk', edge, align = 'left', cls = '' } = {}) {
    const line = colour(edge ?? fill);
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${align}" class="btn ${cls}" style="border-collapse:separate"><tr><td class="bg-${fill} edge-${edge ?? fill}" bgcolor="${colour(fill)}" align="center" style="background-color:${colour(fill)};border:2px solid ${line};border-radius:${t.radius}px;mso-padding-alt:14px 28px"><a href="${esc(href)}" class="fg-${ink} f-body" style="display:inline-block;padding:14px 28px;font-family:${stack('body')};font-size:16px;line-height:20px;font-weight:700;color:${colour(ink)};text-decoration:none;mso-padding-alt:0">${esc(label)}</a></td></tr></table>`;
  }

  return { t, colour, stack, style, src, text, link, table, band, picture, dayNight, button };
}

function darkRules(theme) {
  const rules = [];
  const outlook = [];
  for (const [name, value] of Object.entries(theme.dark)) {
    rules.push(`.fg-${name}{color:${value}!important}.bg-${name}{background-color:${value}!important}.edge-${name}{border-color:${value}!important}`);
    // Outlook.com does not run the media query on its own colours; it marks the elements instead.
    outlook.push(`[data-ogsc] .fg-${name}{color:${value}!important}[data-ogsb] .bg-${name}{background-color:${value}!important}`);
  }
  return `@media (prefers-color-scheme:dark){${rules.join('')}.day{display:none!important}.night{display:block!important;max-height:none!important}}\n${outlook.join('')}`;
}

// A receipt goes on one sheet of paper: white ground, tighter bands, no buttons.
const PRINT = '@media print{body,table,td{background-color:#ffffff!important}.pad{padding-top:8px!important;padding-bottom:8px!important}.noprint{display:none!important}tr{page-break-inside:avoid}@page{margin:12mm}}\n';

export function renderHtml(email, assets) {
  const k = kit(email, assets);
  const { t } = k;
  const faces = t.faces.map((f) => `@font-face{font-family:'${f.family}';src:url('${k.src(`fonts/${f.file}`)}') format('woff2');font-weight:${f.weight ?? '400'};font-style:${f.style ?? 'normal'}}`).join('');
  const webType = Object.entries(t.type).map(([role, v]) => (v.web ? `.f-${role}{font-family:'${v.web}',${v.stack}!important}` : '')).join('');
  const preheader = `${esc(email.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(60)}`;
  return `<!DOCTYPE html>
<html lang="en-GB" dir="ltr" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-email-kind" content="${email.kind}">
<title>${esc(email.subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<!--[if !mso]><!-->
<style>${faces}${webType}</style>
<!--<![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0;width:100%;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table{border-spacing:0}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media only screen and (max-width:620px){
.pad{padding-left:22px!important;padding-right:22px!important}
.stack{display:block!important;width:100%!important;box-sizing:border-box!important}
.big{font-size:${t.phoneBig}px!important;line-height:${Math.round(t.phoneBig * 1.06)}px!important}
.thumb{width:84px!important}
.thumb img{width:72px!important}
.tkt-a{border-radius:14px 14px 0 0!important}
.tkt-b{border-radius:0 0 14px 14px!important;border-left:0!important;border-top-width:3px!important;border-top-style:dashed!important}
.btn-wide{width:100%!important}
.btn-wide a{display:block!important}
}
${darkRules(t)}
${email.printable ? PRINT : ''}</style>
</head>
<body class="bg-page" style="margin:0;padding:0;background-color:${k.colour('page')}">
<div data-preheader style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${k.colour('page')}">${preheader}</div>
<div role="article" aria-roledescription="email" aria-label="${esc(email.subject)}" lang="en-GB">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" bgcolor="${k.colour('page')}" style="background-color:${k.colour('page')}"><tr><td align="center" style="padding:0">
<!--[if mso]><table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${WIDTH}px;margin:0 auto">
${email.rows(k).join('\n')}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body>
</html>
`;
}

/** The plain-text part. `email.plain` is a list of paragraphs; {label, href} becomes a labelled link. */
export function renderText(email) {
  const wrap = (s) => s.split('\n').map((line) => {
    const out = [''];
    for (const word of line.split(' ')) {
      const last = out[out.length - 1];
      if (last && last.length + word.length + 1 > 72) out.push(word);
      else out[out.length - 1] = last ? `${last} ${word}` : word;
    }
    return out.join('\n');
  }).join('\n');
  return `${email.plain.map((p) => (typeof p === 'string' ? wrap(p) : `${p.label}:\n${p.href}`)).join('\n\n')}\n`;
}

const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');

// Calendar lines are limited to 75 octets; a longer one goes on with a leading space.
function fold(line) {
  const out = [''];
  let used = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (used + n > 75) { out.push(' '); used = 1; }
    out[out.length - 1] += ch;
    used += n;
  }
  return out.join('\r\n');
}

/**
 * A calendar file. Dates are 'YYYYMMDD' for whole days (the end day is not included) or
 * 'YYYYMMDDTHHMMSS' for a time on the wall clock where the event happens.
 */
export function renderIcs(event) {
  const when = (name, v) => (v.length === 8 ? `${name};VALUE=DATE:${v}` : `${name}:${v}`);
  return `${[
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//valyrian-design//design-email//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${event.uid}`, `DTSTAMP:${event.stamp}`, when('DTSTART', event.start), when('DTEND', event.end),
    `SUMMARY:${icsText(event.title)}`, `LOCATION:${icsText(event.where)}`, `DESCRIPTION:${icsText(event.details)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n')}\r\n`;
}

/**
 * The headers to give your mail service. A marketing email can be left in one press (RFC 8058);
 * a service email, such as a code or a receipt, has no unsubscribe header.
 */
export function renderHeaders(email) {
  const lines = [`From: ${email.from}`, `Reply-To: ${email.replyTo}`, `Subject: ${email.subject}`];
  if (email.kind === 'marketing') lines.push(`List-Unsubscribe: <${email.unsubscribe}>`, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click');
  return `${lines.join('\n')}\n`;
}

/** Every file one email needs, by name. */
export function render(email, assets) {
  const base = assets.endsWith('/') ? assets : `${assets}/`;
  const files = { 'email.html': renderHtml(email, base), 'email.txt': renderText(email), 'headers.txt': renderHeaders(email) };
  if (email.calendar) files[email.calendar.file] = renderIcs(email.calendar);
  return files;
}
