// The site's behaviour, checked from outside: what gets sent, which events fire, how the form
// refuses a closed day, the phone menu and the page without scripts. Run it on the old and new
// folders and the answers must be identical.
//   node contract.mjs before after
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright'))); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const ORIGIN = 'http://site.test';

async function observe(browser, folder) {
  const root = resolve(folder);
  const posts = [];
  // Every request is answered from the folder or recorded; nothing leaves the machine.
  const serve = async (context) => context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/bookings') { posts.push({ method: route.request().method(), body: route.request().postData() }); return route.fulfill({ status: 200, body: 'ok' }); }
    const file = join(root, url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname);
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  const open = async (options) => { const context = await browser.newContext(options); await serve(context); return context.newPage(); };
  const errors = [];

  const page = await open({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/`);
  for (const id of ['nav_book', 'hero_book', 'hero_prices']) await page.click(`[data-track="${id}"]`);
  const fill = async (day) => {
    await page.fill('[name=name]', 'Sam Sample');
    await page.fill('[name=phone]', '01632 960000');
    await page.fill('[name=email]', 'sam@example.org');
    await page.selectOption('[name=bike_type]', 'cargo');
    await page.selectOption('[name=service]', 'truing');
    await page.fill('[name=drop_date]', day);
    await page.fill('[name=notes]', 'Rubs on one side.');
    await page.click('[data-track=booking_button]');
    await page.waitForFunction(() => !['', 'Sending…'].includes(document.getElementById('form-status').textContent));
    return page.textContent('#form-status');
  };
  const closedDay = await fill('2031-01-05'); // a Sunday
  const openDay = await fill('2031-01-08'); // a Wednesday
  const events = await page.evaluate(() => window.dataLayer);
  const privacy = (await page.goto(`${ORIGIN}/privacy.html`)).status();

  const phone = await open({ viewport: { width: 390, height: 844 } });
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.goto(`${ORIGIN}/`);
  const menu = [await phone.isVisible('#nav-links')];
  await phone.click('#menu-toggle');
  menu.push(await phone.isVisible('#nav-links'), await phone.getAttribute('#menu-toggle', 'aria-expanded'));
  await phone.click('#nav-links a[href="#prices"]');
  menu.push(await phone.isVisible('#nav-links'));

  const plain = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await plain.goto(`${ORIGIN}/`);
  const noScript = { menu: await plain.isVisible('#nav-links a[href="#prices"]'), send: await plain.isVisible('[data-track=booking_button]'), action: await plain.getAttribute('#booking-form', 'action') };
  return { posts, events, closedDay, openDay, privacy, menu, noScript, errors };
}

const [before, after] = process.argv.slice(2);
if (!before || !after) { console.error('Usage: node contract.mjs <old-folder> <new-folder>'); process.exit(2); }
const browser = await chromium.launch();
const [a, b] = [await observe(browser, before), await observe(browser, after)];
await browser.close();
// Faults put right during the upgrade, each named and checked. Everything else must be identical.
// 1. Without scripts the old phone menu could not be opened, so its links were unreachable.
assert.deepEqual([a.noScript.menu, b.noScript.menu], [false, true]);
assert.deepEqual({ ...b, noScript: { ...b.noScript, menu: false } }, a);
assert.equal(b.posts.length, 1);
console.log(JSON.stringify(b, null, 2));
console.log('\nSame behaviour in both versions, apart from the one named fix.');
