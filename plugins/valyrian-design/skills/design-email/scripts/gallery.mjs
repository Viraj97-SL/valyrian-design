#!/usr/bin/env node
// node gallery.mjs [--out file.html]
// One page that shows every built email at 600 px, on a phone, in dark mode and with pictures off.
// It imitates those states in a browser. It is not how Outlook, Gmail or Apple Mail will draw them.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS, SKILL, ids, load } from './build.mjs';
import { render } from './lib.mjs';

export async function gallery() {
  const emails = [];
  for (const id of ids()) {
    const email = await load(id);
    // Addresses become relative to assets/, where this page sits.
    emails.push({ id, subject: email.subject, html: render(email, ASSETS)['email.html'].replaceAll(ASSETS, '') });
  }
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Every email, four ways</title>
<style>
body{margin:0;padding:24px;background:#6f6b66;color:#fff;font:15px/1.5 system-ui,sans-serif}
h1{margin:0 0 4px;font-size:22px}p{margin:0 0 16px;max-width:70ch}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px}
button{font:inherit;padding:10px 18px;border:2px solid #fff;background:none;color:#fff;cursor:pointer}
button[aria-pressed="true"]{background:#fff;color:#222}
button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
main{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start}
figure{margin:0;max-width:100%}figcaption{margin-bottom:8px;max-width:600px}
iframe{display:block;border:0;background:#fff;max-width:100%}
</style>
</head>
<body>
<h1>Every email, four ways</h1>
<p>A browser imitation. Nothing here was opened in Outlook, Gmail or Apple Mail. Web fonts need the folder to be served over HTTP.</p>
<nav aria-label="View">
<button type="button" data-view="wide" aria-pressed="true">600 px</button>
<button type="button" data-view="phone" aria-pressed="false">Phone</button>
<button type="button" data-view="dark" aria-pressed="false">Dark</button>
<button type="button" data-view="off" aria-pressed="false">Pictures off</button>
</nav>
<main></main>
<script>
const EMAILS = ${JSON.stringify(emails).replace(/</g, '\\u003c')};
const main = document.querySelector('main');
function source(html, view) {
  html = html.replace('@media (prefers-color-scheme:dark)', view === 'dark' ? '@media all' : '@media not all');
  if (view === 'off') html = html.replace(/<style>@font-face[\\s\\S]*?<\\/style>/, '').replace(/src="pictures\\/[^"]*"/g, 'src="data:,"');
  return html;
}
function show(view) {
  main.textContent = '';
  for (const email of EMAILS) {
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = email.id + ': ' + email.subject;
    const frame = document.createElement('iframe');
    frame.title = email.subject;
    frame.width = view === 'phone' ? 390 : 640;
    frame.height = 600;
    frame.addEventListener('load', () => {
      const fit = () => { if (frame.contentDocument?.body) frame.height = frame.contentDocument.body.scrollHeight; };
      fit();
      setTimeout(fit, 600);
    });
    frame.srcdoc = source(email.html, view);
    figure.append(caption, frame);
    main.append(figure);
  }
}
for (const button of document.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
    show(button.dataset.view);
  });
}
show('wide');
</script>
</body>
</html>
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--out');
  const out = at < 0 ? join(SKILL, 'assets/preview.html') : resolve(process.argv[at + 1]);
  writeFileSync(out, await gallery());
  console.log(out);
}
