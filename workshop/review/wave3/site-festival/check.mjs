// Drives the real page. node workshop/review/wave3/site-festival/check.mjs [shotDir]
import { createRequire } from "module";
import { execSync } from "child_process";
import http from "http";
import fs from "fs";
import path from "path";
const { chromium } = createRequire("/")(execSync("npm root -g").toString().trim() + "/playwright");
const root = path.resolve("plugins/valyrian-design/skills/design-templates/assets/sites/music-festival");
const shots = process.argv[2];
const types = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2" };
const server = http.createServer((q, res) => {
  let f = path.join(root, path.normalize(q.url.split("?")[0]));
  if (f.endsWith("/")) f += "index.html";
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0, "127.0.0.1");
await new Promise(r => server.on("listening", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
let failed = 0;
const ok = (cond, what) => { if (!cond) failed++; console.log((cond ? "pass " : "FAIL ") + what); };
const open = async (w, h, extra = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], ...extra });
  const page = await ctx.newPage(), errors = [], outside = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
  page.on("request", r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await page.goto(url);
  return { ctx, page, errors, outside };
};

for (const [w, h] of [[320, 700], [390, 844], [768, 1000], [1440, 900]]) {
  const { ctx, page, errors, outside } = await open(w, h);
  const layout = await page.evaluate(() => {
    const small = [...document.querySelectorAll(".set span, .set small, .set b, .tag, .hours span")].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12).length;
    const names = [...document.querySelectorAll(".set > span")].filter(e => parseFloat(getComputedStyle(e).fontSize) < 13).length;
    const spill = [...document.querySelectorAll(".set")].filter(b => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).map(b => b.textContent);
    const targets = [...document.querySelectorAll("button:not([hidden]), header a, input[type=range]")].filter(e => e.offsetParent && e.getBoundingClientRect().height < 24).length;
    const tags = [...document.querySelectorAll(".tag")].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
    let overlap = 0;
    tags.forEach((a, i) => tags.slice(i + 1).forEach(b => { if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlap++; }));
    return { x: document.documentElement.scrollWidth - innerWidth, small, names, spill, targets, overlap };
  });
  ok(layout.x <= 0, `${w}: no sideways scroll`);
  ok(!layout.small && !layout.names, `${w}: act names 13px or more, labels 12px or more`);
  ok(!layout.spill.length, `${w}: nothing spills out of a set ${layout.spill}`);
  ok(!layout.targets, `${w}: targets at least 24px high`);
  ok(!layout.overlap, `${w}: map labels do not collide (${layout.overlap})`);
  ok(!errors.length, `${w}: no console errors ${errors}`);
  ok(!outside.length, `${w}: no requests off the site`);
  if (shots) await page.screenshot({ path: `${shots}/first-${w}.png` });
  await ctx.close();
}

const { ctx, page, errors } = await open(1440, 900);
// every act, on the poster and in the planner, on and off
await page.click("#clear");
let good = 0;
for (let id = 0; id < 24; id++) {
  const act = page.locator(`.act[data-id="${id}"]`);
  await act.click();
  const on = await act.getAttribute("aria-pressed");
  await page.click(`#days button >> nth=${id < 12 ? 0 : 1}`);
  const inGrid = await page.locator(`.set[data-id="${id}"]`).getAttribute("aria-pressed");
  await page.click(`.set[data-id="${id}"]`);
  if (on === "true" && inGrid === "true" && (await act.getAttribute("aria-pressed")) === "false") good++;
}
ok(good === 24, `24 acts toggle from poster and planner (${good})`);
// swap until clean with everything picked, then undo
for (let id = 0; id < 24; id++) await page.click(`.act[data-id="${id}"]`);
for (const d of [0, 1]) {
  await page.click(`#days button >> nth=${d}`);
  let n = 0;
  while (await page.locator("#alerts li.clash button, #alerts li.tight button").count() && n++ < 20) await page.locator("#alerts li button").first().click();
  ok(!(await page.locator("#alerts li.clash, #alerts li.tight").count()), `day ${d + 1}: one-press suggestions clear every problem (${n} presses)`);
  await page.getByRole("button", { name: "Undo" }).click();
  ok(await page.locator("#alerts li.clash, #alerts li.tight").count() > 0, `day ${d + 1}: undo brings the last one back`);
}
// share and reload
await page.click("#clear");
for (const id of [3, 6, 15]) await page.click(`.act[data-id="${id}"]`);
await page.click("#share");
ok(await page.getAttribute("#share", "data-state") === "busy", "share shows busy");
await page.waitForSelector('#share[data-state="done"]');
const link = await page.inputValue("#linkbox");
ok(/#plan=[0-9a-z]+$/.test(link), "share gives a link");
const [download] = await Promise.all([page.waitForEvent("download"), page.click("#ics")]);
const ics = fs.readFileSync(await download.path(), "utf8");
ok((ics.match(/BEGIN:VEVENT/g) || []).length === 3, "calendar file has the three picks");
await page.reload();
ok(await page.locator('.act[aria-pressed="true"]').count() === 3, "picks are saved on the device");
const other = await open(390, 844);
await other.page.goto(link);
await other.page.reload();
ok(await other.page.locator('.act[aria-pressed="true"]').count() === 3 && await other.page.isVisible("#shared"), "shared link opens the same plan and says so");
await other.page.click("#mineback");
ok(await other.page.locator('.act[aria-pressed="true"]').count() === 4, "can go back to own plan");
await other.ctx.close();
// keyboard
await page.click("#days button >> nth=0");
await page.focus('.set[data-id="0"]');
await page.keyboard.press("ArrowDown");
ok(await page.evaluate(() => document.activeElement.dataset.id) === "1", "arrow down moves along a stage");
await page.keyboard.press("ArrowRight");
ok(await page.evaluate(() => document.activeElement.dataset.stage) === "1", "arrow right moves across stages");
const before = await page.evaluate(() => document.activeElement.getAttribute("aria-pressed"));
await page.keyboard.press("Enter");
ok(await page.evaluate(() => document.activeElement.getAttribute("aria-pressed")) !== before, "Enter toggles and focus stays");
// tide drives the map
await page.click("#days button >> nth=0");
for (const [v, wet] of [[900, false], [1300, true]]) {
  await page.fill("#when", String(v));
  ok((await page.textContent("#lowtag")).includes(wet ? "Under water" : "4 min"), `tide at ${v}: map path ${wet ? "flooded" : "dry"}`);
}
// tickets
const buttons = page.locator(".tier .btn:not(:disabled)");
const n = await buttons.count();
for (let i = 0; i < n; i++) await buttons.nth(i).click();
await page.waitForFunction(k => document.querySelectorAll('.tier [data-state="done"]').length === k, n);
ok(n === 4 && await page.locator(".tier .btn:disabled").count() === 1, "ticket states: four actions, one sold out");
// marquees move, pause and stay full
for (let i = 0; i < 3; i++) {
  const box = page.locator("[data-marquee]").nth(i);
  await box.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const x = () => box.locator(".track").evaluate(t => t.style.transform);
  const a = await x(); await page.waitForTimeout(400);
  ok(a !== await x(), `marquee ${i + 1} moves`);
  await box.locator(".pause").click(); await page.waitForTimeout(100);
  const b = await x(); await page.waitForTimeout(400);
  ok(b === await x(), `marquee ${i + 1} pauses`);
  ok(await box.evaluate(e => e.querySelector(".track").getBoundingClientRect().right >= e.getBoundingClientRect().right), `marquee ${i + 1} has no gap`);
}
// offline after one visit
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); await page.waitForLoadState("networkidle");
await ctx.setOffline(true);
await page.reload();
ok(await page.locator(".set").count() === 12 && await page.evaluate(() => document.fonts.check("900 20px Anybody")), "plan and type load with no network");
ok(!errors.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)).length, `no console errors while driving ${errors}`);
await ctx.close();

const still = await open(390, 844, { reducedMotion: "reduce" });
await still.page.locator("[data-marquee]").first().scrollIntoViewIfNeeded();
await still.page.waitForTimeout(500);
ok(await still.page.evaluate(() => [...document.querySelectorAll(".track")].every(t => !t.style.transform) && [...document.querySelectorAll(".pause")].every(b => b.hidden) && !document.getAnimations().length), "reduced motion: everything still");
await still.ctx.close();
await browser.close();
server.close();
console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
