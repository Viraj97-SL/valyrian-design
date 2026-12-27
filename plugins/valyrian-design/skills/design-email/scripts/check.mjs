#!/usr/bin/env node
// node check.mjs [folder ...] [--sending]
// Checks built emails (a folder with email.html and email.txt). With --sending, sample addresses fail too.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMIT = 100 * 1024;
const STYLE_LIMIT = 16 * 1024; // Gmail ignores a longer <style>, see references/support.md
const VOID = new Set(['meta', 'img', 'br', 'hr', 'link', 'input', 'source', 'area', 'base', 'col', 'wbr']);

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? '')]));
const css = (s = '') => Object.fromEntries(s.split(';').map((d) => d.split(/:(.*)/s)).filter((p) => p.length > 1).map(([k, v]) => [k.trim().toLowerCase(), v.replace('!important', '').trim()]));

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

/** Every run of visible text and every alt text, with the colour it sits on. */
export function textRuns(html, dark = false) {
  const night = dark ? darkClasses(html) : {};
  const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(style|script|title)\b[\s\S]*?<\/\1>/gi, '');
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
      if (tag === 'img' && a.alt && (!hidden || (dark && /\bnight\b/.test(a.class)))) runs.push({ text: a.alt, color, bg });
      if (!VOID.has(tag) && !rest.trimEnd().endsWith('/')) stack.push({ tag, color, bg, hidden });
    } else if (words && !top.hidden) {
      const text = words.replace(/&(nbsp|zwnj|#847);/g, '').trim();
      if (text) runs.push({ text: decode(text), color: top.color, bg: top.bg });
    }
  }
  return runs;
}

/** Problems as [code, message]. `txt` is the plain-text part, or null if there is none. */
export function check(html, txt, { sending = false } = {}) {
  const problems = [];
  const add = (code, message) => problems.push([code, message]);
  const size = Buffer.byteLength(html);
  if (size > LIMIT) add('size', `HTML is ${(size / 1024).toFixed(1)} KB, over ${LIMIT / 1024} KB`);
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  const styleSize = Buffer.byteLength(styles.join(''));
  if (styleSize > STYLE_LIMIT) add('style-size', `<style> is ${styleSize} bytes, over ${STYLE_LIMIT}`);

  const inline = [...html.matchAll(/\sstyle="([^"]*)"/gi)].map((m) => m[1]);
  const all = [...styles, ...inline].join(';').replace(/@font-face\{[^}]*\}/g, '');
  for (const [name, pattern] of [
    ['flex', /display\s*:\s*(inline-)?flex/i], ['grid', /display\s*:\s*(inline-)?grid/i], ['position', /(^|[;{\s])position\s*:/i],
    ['float', /(^|[;{\s])float\s*:/i], ['background-image', /url\(|background-image/i], ['css-variables', /var\(--/i], ['calc', /calc\(/i], ['import', /@import/i],
  ]) if (pattern.test(all)) add('css', `unsupported or unreliable CSS: ${name}`);
  const element = /<(script|form|svg|video|audio|iframe|object|canvas|button|input|link)\b/i.exec(html.replace(/<!--[\s\S]*?-->/g, ''));
  if (element) add('element', `<${element[1].toLowerCase()}> does not work in email`);
  if (!/<html[^>]*\slang="/i.test(html)) add('lang', 'no lang on <html>');
  if (!/<title>\s*\S/i.test(html)) add('title', 'no <title>');

  for (const m of html.matchAll(/<table\b([^>]*)>/gi)) if (attrs(m[1]).role !== 'presentation') add('table-role', 'a table without role="presentation"');
  for (const m of html.matchAll(/<img\b((?:"[^"]*"|[^">])*)>/gi)) {
    const a = attrs(m[1]);
    const name = a.src?.split('/').pop() ?? '(no src)';
    if (!a.alt?.trim()) add('alt', `${name}: no alt text`);
    if (!a.width || !a.height) add('img-size', `${name}: needs width and height attributes`);
    if (!/^(https:|cid:)/.test(a.src ?? '')) add('img-src', `${name}: src must be https or cid`);
    if (/\.(webp|svg|avif)(\?|$)/i.test(a.src ?? '')) add('img-format', `${name}: use JPEG, PNG or GIF`);
  }

  const links = [...html.matchAll(/<a\b((?:"[^"]*"|[^">])*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: attrs(m[1]).href, label: m[2].replace(/<[^>]*>/g, '').trim() }));
  for (const { href, label } of links) {
    if (!href || href === '#' || /^\s*javascript:/i.test(href)) add('link', `"${label}" goes nowhere`);
    else if (!/^(https:|mailto:|tel:)/.test(href)) add('link', `"${label}" is not https, mailto or tel: ${href}`);
    if (!label) add('link-label', `a link to ${href} has no words`);
  }

  if (txt == null || !txt.trim()) add('text', 'no plain-text version');
  else {
    for (const { href } of links) if (href?.startsWith('https:') && !txt.includes(href)) add('text-link', `the plain-text version lacks ${href}`);
    if (/<[a-z/][^>]*>/i.test(txt)) add('text', 'the plain-text version contains HTML');
  }
  if (/\{\{\s*[\w.]+\s*\}\}|\$\{|\bundefined\b|\bNaN\b/.test(html + (txt ?? ''))) add('placeholder', 'something was not filled in');
  if (/name="x-email-kind" content="marketing"/.test(html)) {
    if (!links.some((l) => /unsubscribe/i.test(l.label)) || !/unsubscribe/i.test(txt ?? '')) add('unsubscribe', 'marketing mail needs an unsubscribe link in both versions');
  }
  if (sending && /https?:\/\/(www\.)?example\.(com|org|net)/.test(html + (txt ?? ''))) add('sample', 'still has sample addresses (example.com)');

  for (const dark of [false, true]) {
    const seen = new Set();
    for (const r of textRuns(html, dark)) {
      const ratio = contrast(r.color, r.bg);
      const key = `${r.color} on ${r.bg}`;
      if (ratio < 4.5 && !seen.has(key)) {
        seen.add(key);
        add('contrast', `${dark ? 'dark' : 'light'}: "${r.text.slice(0, 40)}" is ${ratio.toFixed(2)}:1 (${key})`);
      }
    }
  }
  return problems;
}

export function checkFolder(dir, options) {
  const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null);
  const html = read('email.html');
  if (html == null) return [['missing', 'no email.html']];
  return check(html, read('email.txt'), options);
}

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
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${dir}`);
    for (const [code, message] of problems) console.log(`     ${code}: ${message}`);
  }
  process.exitCode = bad ? 1 : 0;
}
