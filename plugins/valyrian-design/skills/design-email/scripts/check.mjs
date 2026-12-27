#!/usr/bin/env node
// node check.mjs [folder ...] [--sending]
// Checks built emails (a folder with email.html, email.txt and headers.txt). Each problem gives the
// file, the line and what to change. With --sending, sample addresses fail too.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMIT = 100 * 1024; // Gmail has been seen to cut a message at about 102 kB, see references/support.md
const STYLE_LIMIT = 16 * 1024; // Gmail ignores a longer <style>, see references/support.md
const VOID = new Set(['meta', 'img', 'br', 'hr', 'link', 'input', 'source', 'area', 'base', 'col', 'wbr']);

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? '')]));
const css = (s = '') => Object.fromEntries(s.split(';').map((d) => d.split(/:(.*)/s)).filter((p) => p.length > 1).map(([k, v]) => [k.trim().toLowerCase(), v.replace('!important', '').trim()]));
// Comments are blanked, not removed, so that every position still gives the right line.
const blankComments = (s) => s.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
const lineOf = (s, index) => s.slice(0, index).split('\n').length;

export function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The colour each dark-mode class sets, read from the prefers-color-scheme block. */
function darkClasses(html) {
  const out = {};
  const start = html.indexOf('@media (prefers-color-scheme:dark)');
  if (start < 0) return out;
  const block = html.slice(start, html.indexOf('\n', start));
  for (const m of block.matchAll(/\.((?:fg|bg)-[\w-]+)\{(?:background-)?color:(#[0-9a-f]{3,6})/gi)) out[m[1]] = m[2];
  return out;
}

/** Every run of visible text and every alt text, with its line and the colour it sits on. */
export function textRuns(html, dark = false) {
  const night = dark ? darkClasses(html) : {};
  const clean = blankComments(html).replace(/<(style|script|title)\b[\s\S]*?<\/\1>/gi, (c) => c.replace(/[^\n]/g, ' '));
  const stack = [{ tag: '', color: '#000000', bg: '#ffffff', hidden: false }];
  const runs = [];
  for (const m of clean.matchAll(/<\/([\w:-]+)\s*>|<([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>|<![^>]*>|([^<]+)/g)) {
    const [, close, open, rest, words] = m;
    const top = stack[stack.length - 1];
    if (close) {
      const i = stack.map((s) => s.tag).lastIndexOf(close.toLowerCase());
      if (i > 0) stack.length = i;
    } else if (open) {
      const tag = open.toLowerCase();
      const a = attrs(rest);
      const s = css(a.style);
      let color = s.color?.startsWith('#') ? s.color : top.color;
      let bg = s['background-color']?.startsWith('#') ? s['background-color'] : a.bgcolor || top.bg;
      for (const c of (a.class ?? '').split(/\s+/)) {
        if (night[c] && c.startsWith('fg-')) color = night[c];
        if (night[c] && c.startsWith('bg-')) bg = night[c];
      }
      const hidden = top.hidden || s.display === 'none';
      // The night picture is shown in dark mode, so its alt text is read there.
      if (tag === 'img' && a.alt && (!hidden || (dark && /\bnight\b/.test(a.class)))) runs.push({ text: a.alt, color, bg, line: lineOf(clean, m.index) });
      if (!VOID.has(tag) && !rest.trimEnd().endsWith('/')) stack.push({ tag, color, bg, hidden });
    } else if (words && !top.hidden) {
      const text = words.replace(/&(nbsp|zwnj|#847);/g, '').trim();
      if (text) runs.push({ text: decode(text), color: top.color, bg: top.bg, line: lineOf(clean, m.index) });
    }
  }
  return runs;
}

// What to change, for each kind of problem.
export const FIX = {
  missing: 'build the email first: node scripts/build.mjs',
  size: 'cut sections or move the detail to a page on your site and link to it',
  'style-size': 'keep layout in inline styles and remove unused rules from <style>',
  css: 'lay it out with tables and cell padding; for a background use bgcolor',
  element: 'remove it: link to a web page for anything that needs input, sound or movement',
  lang: 'add lang="en-GB" (or the right language) to <html>',
  title: 'add a <title> that repeats the subject',
  preheader: 'add one hidden line at the top of <body>, marked data-preheader, that adds to the subject',
  h1: 'give the email exactly one <h1>: the thing the reader must know',
  'table-role': 'add role="presentation" to the table',
  alt: 'add alt text that says what the picture shows',
  'img-size': 'add a width attribute in pixels, so Outlook does not show the file at full size',
  'img-src': 'host the picture and use its https address',
  'img-format': 'save it as JPEG, PNG or GIF',
  link: 'use a full https, mailto or tel address',
  'link-label': 'put words in the link, or alt text on the picture inside it',
  text: 'write a plain-text version with the same facts and no tags',
  'text-link': 'add the address to the plain-text version',
  placeholder: 'fill in the value before building',
  'reply-to': 'set replyTo to an address a person reads, not a no-reply one',
  unsubscribe: 'add an unsubscribe link in both versions and set unsubscribe on the template',
  'service-unsubscribe': 'remove the List-Unsubscribe headers: a code, receipt or notice is not a mailing list',
  sample: 'replace every example address with your own',
  contrast: 'darken the text or lighten the ground until the ratio is at least 4.5:1',
};

/** Problems as { code, file, line, message, fix }. `txt` and `headers` are null when there is none. */
export function check(html, txt, { sending = false, headers = null } = {}) {
  const problems = [];
  const add = (code, message, line = 1, file = 'email.html') => problems.push({ code, file, line, message, fix: FIX[code] });
  const body = blankComments(html);
  const each = (pattern, source = body) => [...source.matchAll(pattern)].map((m) => ({ m, line: lineOf(source, m.index) }));

  const size = Buffer.byteLength(html);
  if (size > LIMIT) add('size', `the HTML is ${(size / 1024).toFixed(1)} KB, over ${LIMIT / 1024} KB`);
  const styles = each(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, html);
  const styleSize = Buffer.byteLength(styles.map((s) => s.m[1]).join(''));
  if (styleSize > STYLE_LIMIT) add('style-size', `<style> is ${styleSize} bytes, over ${STYLE_LIMIT}`, styles[0].line);

  const places = [...styles, ...each(/\sstyle="([^"]*)"/gi)];
  for (const [name, pattern] of [
    ['flex', /display\s*:\s*(inline-)?flex/i], ['grid', /display\s*:\s*(inline-)?grid/i], ['position', /(^|[;{\s])position\s*:/i],
    ['float', /(^|[;{\s])float\s*:/i], ['background-image', /url\(|background-image/i], ['css-variables', /var\(--/i], ['calc', /calc\(/i], ['import', /@import/i],
  ]) {
    const hit = places.find(({ m }) => pattern.test(m[1].replace(/@font-face\{[^}]*\}/g, '')));
    if (hit) add('css', `unsupported or unreliable CSS: ${name}`, hit.line);
  }
  for (const { m, line } of each(/<(script|form|svg|video|audio|iframe|object|canvas|button|input|link)\b/gi)) add('element', `<${m[1].toLowerCase()}> does not work in email`, line);
  if (!/<html[^>]*\slang="/i.test(body)) add('lang', 'no lang on <html>');
  if (!/<title>\s*\S/i.test(body)) add('title', 'no <title>');
  if (!/<div[^>]*\bdata-preheader\b[^>]*>\s*[^<&\s]/i.test(body)) add('preheader', 'no preview line');
  const h1 = each(/<h1\b/gi);
  if (h1.length !== 1) add('h1', `${h1.length} <h1> headings`, h1[1]?.line);

  for (const { m, line } of each(/<table\b([^>]*)>/gi)) if (attrs(m[1]).role !== 'presentation') add('table-role', 'a table without role="presentation"', line);
  for (const { m, line } of each(/<img\b((?:"[^"]*"|[^">])*)>/gi)) {
    const a = attrs(m[1]);
    const name = a.src?.split('/').pop() ?? '(no src)';
    if (!a.alt?.trim()) add('alt', `${name} has no alt text`, line);
    if (!a.width) add('img-size', `${name} has no width`, line);
    if (!/^(https:|cid:)/.test(a.src ?? '')) add('img-src', `${name} is not https or cid`, line);
    if (/\.(webp|svg|avif)(\?|$)/i.test(a.src ?? '')) add('img-format', `${name} is in a format some mail programs do not draw`, line);
  }

  const links = each(/<a\b((?:"[^"]*"|[^">])*)>([\s\S]*?)<\/a>/gi).map(({ m, line }) => ({ line, href: attrs(m[1]).href, label: m[2].replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi, '$1').replace(/<[^>]*>/g, '').trim() }));
  for (const { href, label, line } of links) {
    if (!href || href === '#' || /^\s*javascript:/i.test(href)) add('link', `"${label}" goes nowhere`, line);
    else if (!/^(https:|mailto:|tel:)/.test(href)) add('link', `"${label}" is not https, mailto or tel: ${href}`, line);
    if (!label) add('link-label', `the link to ${href} has no words`, line);
  }

  if (txt == null || !txt.trim()) add('text', 'no plain-text version', 1, 'email.txt');
  else {
    for (const { href, line } of links) if (href?.startsWith('https:') && !txt.includes(href)) add('text-link', `email.txt lacks ${href}`, line);
    const tag = /<[a-z/][^>]*>/i.exec(txt);
    if (tag) add('text', `HTML in the plain-text version: ${tag[0]}`, lineOf(txt, tag.index), 'email.txt');
  }
  for (const [file, source] of [['email.html', html], ['email.txt', txt ?? '']]) {
    const hit = /\{\{\s*[\w.]+\s*\}\}|\$\{|\bundefined\b|\bNaN\b/.exec(source);
    if (hit) add('placeholder', `not filled in: ${hit[0]}`, lineOf(source, hit.index), file);
  }

  const marketing = /name="x-email-kind" content="marketing"/.test(html);
  if (headers != null) {
    const reply = /^Reply-To:\s*(.*)$/im.exec(headers)?.[1] ?? '';
    if (!reply.includes('@') || /no[-_.]?reply|donotreply/i.test(reply)) add('reply-to', reply ? `replies go to ${reply}` : 'no Reply-To', 1, 'headers.txt');
    const listed = /^List-Unsubscribe:/im.test(headers) && /^List-Unsubscribe-Post:\s*List-Unsubscribe=One-Click/im.test(headers);
    if (marketing && !listed) add('unsubscribe', 'marketing mail without both List-Unsubscribe headers', 1, 'headers.txt');
    if (!marketing && /^List-Unsubscribe/im.test(headers)) add('service-unsubscribe', 'service mail with a List-Unsubscribe header', 1, 'headers.txt');
  }
  if (marketing && (!links.some((l) => /unsubscribe/i.test(l.label)) || !/unsubscribe/i.test(txt ?? ''))) add('unsubscribe', 'no unsubscribe link in both versions');
  if (sending) {
    for (const [file, source] of [['email.html', html], ['email.txt', txt ?? ''], ['headers.txt', headers ?? '']]) {
      const hit = /example\.(com|org|net)\b/.exec(source);
      if (hit) add('sample', 'still has sample addresses (example.com)', lineOf(source, hit.index), file);
    }
  }

  for (const dark of [false, true]) {
    const seen = new Set();
    for (const r of textRuns(html, dark)) {
      const ratio = contrast(r.color, r.bg);
      const key = `${r.color} on ${r.bg}`;
      if (ratio < 4.5 && !seen.has(key)) {
        seen.add(key);
        add('contrast', `${dark ? 'dark' : 'light'}: "${r.text.slice(0, 40)}" is ${ratio.toFixed(2)}:1 (${key})`, r.line);
      }
    }
  }
  return problems;
}

export function checkFolder(dir, options) {
  const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null);
  const html = read('email.html');
  if (html == null) return [{ code: 'missing', file: 'email.html', line: 1, message: 'no email.html', fix: FIX.missing }];
  return check(html, read('email.txt'), { headers: read('headers.txt') ?? '', ...options });
}

export const report = (dir, problems) => [`${problems.length ? 'FAIL' : 'ok  '} ${dir}`, ...problems.map((p) => `     ${p.file}:${p.line}  ${p.code}: ${p.message}\n        fix: ${p.fix}`)].join('\n');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const sending = args.includes('--sending');
  let dirs = args.filter((a) => a !== '--sending');
  if (!dirs.length) {
    const built = fileURLToPath(new URL('../assets/built/', import.meta.url));
    dirs = readdirSync(built).map((d) => join(built, d));
  }
  let bad = 0;
  for (const dir of dirs) {
    const problems = checkFolder(dir, { sending });
    bad += problems.length;
    console.log(report(dir, problems));
  }
  process.exitCode = bad ? 1 : 0;
}
