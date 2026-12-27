import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, SKILLS, project, run } from './helpers.mjs';
import { compare, inventory, readPage, readScripts, readStyle } from '../plugins/valyrian-design/skills/design-upgrade/scripts/inventory.mjs';

const SKILL = join(SKILLS, 'design-upgrade');
const INVENTORY = join(SKILL, 'scripts/inventory.mjs');
const EXAMPLE = join(ROOT, 'examples/upgrade');

const PAGE = `<!DOCTYPE html><html lang="en"><head><title>Shop</title><meta name="description" content="Repairs">
<script type="application/ld+json">{"@type":"Store","name":"Shop","telephone":"1"}</script></head><body>
<h1>Repairs</h1><a href="#book">Book</a><a href="help.html">Help</a><img src="a.jpg" alt="A wheel">
<!-- <a href="/old">commented out</a> -->
<p>Full service £85. Open Tuesday 8:30. Ring 01632 960418.</p>
<section id="book"><form name="booking" action="/send" method="post">
<input name="phone" type="tel" required><select name="job"><option value="a">A</option><option value="b">B</option></select>
<button data-track="send">Send</button></form><p id="status"></p></section>
<script>if (1 < 2) document.getElementById('status'); window.dataLayer.push({ event: 'booked' }); fetch('/send');</script></body></html>`;
const SITE = { 'index.html': PAGE, 'help.html': '<html lang="en"><title>Help</title><h1>Help</h1><a href="index.html#book">Book</a></html>' };
const changed = (t, edit, files = SITE) => compare(inventory(project(t, SITE)), inventory(project(t, { ...files, 'index.html': edit(PAGE) })));

test('inventory reads what a redesign must keep', () => {
  const { page, inline } = readPage(PAGE);
  assert.equal(page.title, 'Shop');
  assert.deepEqual(page.links, ['#book', 'help.html']);
  assert.deepEqual(page.forms[0].fields, [{ name: 'phone', type: 'tel', required: true, values: [] }, { name: 'job', type: 'select', required: false, values: ['a', 'b'] }]);
  assert.deepEqual(page.headings, [{ level: 1, text: 'Repairs' }]);
  for (const fact of ['£85', '8:30', '01632 960418', 'Tuesday']) assert.ok(page.facts.includes(fact), fact);
  assert.deepEqual(page.tracking, ['data-track=send']);
  const scripts = readScripts(inline.js.join('\n'));
  assert.deepEqual([scripts.ids, scripts.events, scripts.endpoints], [['status'], ['booked'], ['/send']]);
});

test('inventory reads fonts, colours and radii, including the font shorthand', () => {
  const style = readStyle(`a{font: 800 clamp(2rem, 5vw, 4rem)/1 'Shoulders', sans-serif; color:#FFF; border-radius: 8px} b{font-family: inherit} c{font:600 1rem Inter,system-ui}`);
  assert.deepEqual(style, { fonts: ['Inter', 'Shoulders'], colours: ['#fff'], radii: ['8px'] });
});

test('an unchanged copy loses nothing', (t) => {
  assert.deepEqual(changed(t, (p) => p).broken, []);
});

test('each kind of loss is reported', (t) => {
  const cases = [
    [(p) => p.replace('name="phone"', 'name="telephone"'), /field gone: phone/],
    [(p) => p.replace('action="/send"', 'action="/other"'), /action changed/],
    [(p) => p.replace('name="booking"', 'name="book"'), /form gone: booking/],
    [(p) => p.replace('<option value="b">B</option>', ''), /choice gone from job: b/],
    [(p) => p.replace('<select name="job">', '<select name="job" required>'), /became required: job/],
    [(p) => p.replace('<button', '<input name="age" required><button'), /new required field: age/],
    [(p) => p.replace('<a href="help.html">Help</a>', ''), /link gone: help\.html/],
    [(p) => p.replace('<section id="book">', '<section id="booking">'), /anchor target gone: book/],
    [(p) => p.replace(' id="status"', ''), /id used by a script is gone: status/],
    [(p) => p.replace(' data-track="send"', ''), /tracking or test attribute gone/],
    [(p) => p.replace("event: 'booked'", "event: 'book'"), /analytics event gone: booked/],
    [(p) => p.replace('<meta name="description" content="Repairs">', ''), /meta gone: description/],
    [(p) => p.replace(',"telephone":"1"', ''), /structured data gone or thinner/],
    [(p) => p.replace('<h1>Repairs</h1>', '<p>Repairs</p>'), /exactly one h1/],
    [(p) => p.replace('href="help.html"', 'href="hlep.html"'), /missing page: hlep\.html/],
    [(p) => p.replace('href="#book"', 'href="#bok"'), /missing anchor: #bok/],
  ];
  for (const [edit, expected] of cases) assert.match(changed(t, edit).broken.join('\n'), expected);
});

test('a missing page is broken, and new wording and missing facts are only to check', (t) => {
  assert.match(compare(inventory(project(t, SITE)), inventory(project(t, { 'index.html': PAGE }))).broken.join('\n'), /help\.html: page is gone/);
  const { broken, review } = changed(t, (p) => p.replace('<h1>Repairs</h1>', '<h1>We repair</h1>').replace('£85', 'a fair price'));
  assert.deepEqual(broken, []);
  assert.match(review.join('\n'), /heading gone or reworded: Repairs/);
  assert.match(review.join('\n'), /fact no longer on the page: £85/);
});

test('the command writes JSON, compares it and sets the exit code', (t) => {
  const site = project(t, SITE);
  const out = join(project(t), 'before.json');
  assert.equal(run(INVENTORY, [site, '--out', out]).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')).routes, ['/', '/help.html']);
  assert.equal(run(INVENTORY, ['--compare', out, site]).status, 0);
  const broken = run(INVENTORY, ['--compare', out, project(t, { 'index.html': PAGE }), '--json']);
  assert.equal(broken.status, 1);
  assert.ok(JSON.parse(broken.stdout).broken.length);
  for (const args of [[], ['--compare', out], [join(site, 'nowhere')], [project(t)]]) assert.equal(run(INVENTORY, args).status, 2, args.join(' '));
});

test('before-after explains a bad call without needing a browser', (t) => {
  for (const args of [[], [project(t), '/no/such/folder'], [project(t), project(t), project(t)], [project(t), project(t), '--widths', '10']]) assert.equal(run(join(SKILL, 'scripts/before-after.mjs'), args).status, 2);
});

test('the skill body stays short and describes about fifteen moves in full', () => {
  assert.ok(readFileSync(join(SKILL, 'SKILL.md'), 'utf8').split('\n---\n')[1].split('\n').length < 130);
  const moves = readFileSync(join(SKILL, 'references/moves.md'), 'utf8').split(/^## \d+\. /m).slice(1);
  assert.ok(moves.length >= 15);
  for (const move of moves) for (const part of ['**Symptom:**', '**Why generic:**', '**Do:**', '```', '**Risk:**', '**Not when:**']) assert.ok(move.includes(part), `${move.split('\n')[0]}: ${part}`);
});

test('the worked example loses nothing and leaves the behaviour file alone', () => {
  const { broken } = compare(inventory(join(EXAMPLE, 'before')), inventory(join(EXAMPLE, 'after')));
  assert.deepEqual(broken, []);
  assert.equal(readFileSync(join(EXAMPLE, 'after/app.js'), 'utf8'), readFileSync(join(EXAMPLE, 'before/app.js'), 'utf8'));
});

test('the worked example ships every picture, frame and font licence, and calls nothing outside', () => {
  const after = join(EXAMPLE, 'after');
  const html = readFileSync(join(after, 'index.html'), 'utf8');
  for (const [, path] of html.matchAll(/(?:src|srcset)="([^"]+)"/g)) assert.ok(existsSync(join(after, path)), path);
  const spin = JSON.parse(readFileSync(join(after, 'img/spin/spin.json'), 'utf8'));
  let bytes = 0;
  for (const [name, { frames }] of Object.entries(spin)) {
    for (const file of ['blur', ...Array.from({ length: frames }, (_, i) => String(i).padStart(2, '0'))]) bytes += statSync(join(after, `img/spin/${name}-${file}.webp`)).size;
  }
  assert.ok(bytes < 4_000_000, `frames weigh ${bytes} bytes`);
  for (const font of ['bigshoulders', 'familjengrotesk']) assert.ok(existsSync(join(after, `fonts/${font}-OFL.txt`)), font);
  for (const file of ['styles.css', 'spin.js', 'index.html']) assert.doesNotMatch(readFileSync(join(after, file), 'utf8'), /(?:src=|url\(|fetch\()\s*['"]?https?:/, file);
});
