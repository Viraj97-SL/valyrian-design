import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const F = '/home/user/valyrian-design/plugins/valyrian-design/skills/design-library/fonts/';
const faces = [['garamond','ebgaramond'],['garamondi','ebgaramond-italic'],['hand','caveat'],['fraunces','fraunces'],['sans','dmsans'],['yserif','youngserif'],['cond','antonio'],['besley','besley']]
  .map(([n,f]) => `@font-face{font-family:${n};src:url(file://${F}${f}.woff2)}`).join('');
const base = `${faces}*{box-sizing:border-box;margin:0;padding:0}html,body{width:1440px;height:900px;overflow:hidden}
body{background-size:1440px 900px;font:19px/1.5 sans;color:#231c14}
body>*{position:absolute}.btn{display:flex;align-items:center;justify-content:center;border:0;font:600 19px sans;border-radius:6px;height:58px}
.in{display:block;width:100%;height:100%}`;
const shots = {};

shots.book = `<style>h2{font:500 62px/1.04 garamond;left:176px;top:170px;width:440px;letter-spacing:-.01em}
.r{left:176px;top:330px;width:430px;font:25px/1.45 garamond}
.d{left:176px;top:470px;width:430px;border-top:1px solid #7a6650;padding-top:18px;font:italic 21px/1.45 garamondi}
.rule{left:776px;width:496px;height:1px;background:#8fa0b4}
.n{left:790px;font:38px hand;color:#1d2a52}.i{left:790px;font:36px hand;color:#4a5170}
.cap{left:776px;top:158px;width:496px;text-align:center;font:italic 24px garamondi;color:#4a3a28}
.m{left:776px;width:496px;height:1px;background:#c98c80;top:204px}</style>
<h2>Sign the visitors’ book</h2>
<p class="r">One letter on the first Sunday of the month: what is in bloom, and which rooms are free.</p>
<p class="d">Free. Leave with one click from any letter. We never pass your address on.</p>
<p class="cap">Guests so far (sample)</p><div class="m"></div>
${[270,334,398,462,526,590,654].map(y=>`<div class="rule" style="top:${y}px"></div>`).join('')}
<div class="n" style="top:222px;transform:rotate(-1.2deg)">R. Okafor, from Leeds</div>
<div class="n" style="top:287px;transform:rotate(.6deg);color:#24201c">Priya &amp; Sam, Cork</div>
<div class="n" style="top:351px;transform:rotate(-.5deg)">M. Lindqvist, Malmö</div>
<div class="i" style="top:413px;color:#1d2a52">you@example.org<span style="display:inline-block;width:2px;height:34px;background:#1d2a52;vertical-align:-6px;margin-left:4px"></span></div>
<button class="btn" style="left:776px;top:690px;width:250px;background:#22305c;color:#f6efe0">Sign the book</button>`;

shots.door = `<style>h2{font:600 64px/1.03 fraunces;left:892px;top:232px;width:500px;letter-spacing:-.02em;color:#24313c}
.r{left:892px;top:392px;width:470px;font-size:22px;color:#33302a}.d{left:892px;top:630px;width:470px;font-size:18px;color:#4a453c}
.s{left:218px;top:335px;width:324px;height:170px;text-align:center;color:#a5281d}
.s b{display:block;font:700 82px/1.05 fraunces;letter-spacing:.06em;padding-top:12px}.s span{font:600 21px sans;color:#3b3128}</style>
<div class="s"><b>OPEN</b><span>until 5.30 today</span></div>
<h2>Come in, or ring first</h2>
<p class="r">Bring the broken thing with you. We look at it at the counter and tell you what it would cost.</p>
<button class="btn" style="left:892px;top:532px;width:300px;background:#24313c;color:#f7f2e6">Call 01632 960 214</button>
<p class="d">Looking is free. No booking needed. Sample shop and number.</p>`;

const keyNo = [1,2,4,5,7,8];
shots.keys = `<style>h2{font:62px/1.08 yserif;left:90px;top:210px;width:480px;color:#2b1f14}
.r{left:90px;top:376px;width:440px;font-size:22px}.d{left:90px;top:620px;width:430px;font-size:18px;color:#453a2e}
.f{width:64px;margin:-18px 0 0 -32px;text-align:center;font:30px yserif;color:#24170a}</style>
<h2>Six rooms left for May</h2>
<p class="r">Every key on its hook is a free room. Take one down to see its window, its bed and its price.</p>
<button class="btn" style="left:90px;top:522px;width:270px;background:#2b1f14;color:#f7efdf">Take key number 4</button>
<p class="d">From £95 a night. No card to hold a room. Cancel free until 7 days before. Sample prices.</p>
${[[0,0],[1,0],[3,0],[0,1],[2,1],[3,1]].map(([c,r],i)=>`<div class="f" style="left:${828+c*130}px;top:${346+r*292}px">${keyNo[i]}</div>`).join('')}`;

shots.queue = `<style>h2{font:700 76px/1.02 cond;left:112px;top:190px;width:560px;text-transform:uppercase;color:#1e1b17}
.r{left:112px;top:410px;width:520px;font-size:23px}.d{left:112px;top:650px;width:500px;font-size:18px;color:#3f3a32}
.face{left:916px;top:246px;width:204px;height:188px;text-align:center;font:600 17px sans;color:#4a4136;padding-top:30px}.face b{display:block;font:700 96px/1.1 cond;color:#1e1b17}
.t{left:940px;top:610px;width:160px;text-align:center;color:#2a1a0c;font:600 16px sans}.t b{display:block;font:700 108px/1.15 cond}</style>
<h2>Take a number for the autumn class</h2>
<p class="r">Twelve wheels, one evening a week. When a seat comes free we email the lowest number first.</p>
<button class="btn" style="left:112px;top:556px;width:260px;background:#a92318;color:#fff">Pull a ticket</button>
<p class="d">Joining the list costs nothing. You can give up your number at any time. Sample class.</p>
<div class="face">on the list<b>17</b></div>
<div class="t">your place<b>18</b>keep this</div>`;

shots.post = `<style>h2{font:600 52px/1.08 besley;left:146px;top:150px;width:330px;color:#fff4e2}
.r{left:146px;top:300px;width:320px;font-size:20px;color:#fff4e2}.d{left:146px;top:480px;width:320px;font-size:17px;color:#fff4e2}
.c{left:800px;top:236px;width:412px;height:590px;color:#221a12}
.c h3{font:600 30px besley;border-bottom:2px solid #221a12;padding-bottom:10px}
.o{display:flex;gap:14px;align-items:center;margin-top:22px;font-size:20px}.o i{width:26px;height:26px;border:2px solid #221a12;font:32px/18px hand;color:#1d2a52;font-style:normal;padding-left:3px}
.l{margin-top:26px;border-bottom:1px solid #6b5c48;font:15px sans;color:#2e251c}.l em{display:block;font:30px hand;color:#1d2a52;font-style:normal}</style>
<h2>Post us the job</h2>
<p class="r">Tick what you need and where you are. A written quote comes back within two working days.</p>
<p class="d">Quotes are free and hold for 30 days. Saying no costs nothing. Sample firm.</p>
<div class="c"><h3>Reply card</h3>
<div class="o"><i>✓</i>Sash windows</div><div class="o"><i></i>Doors and frames</div><div class="o"><i>✓</i>Outside walls</div>
<div class="l">Town or postcode<em>Hebden Bridge</em></div><div class="l">Email<em>you@example.org</em></div>
<button class="btn" style="position:absolute;left:0;top:440px;width:412px;background:#221a12;color:#f7efdf">Post the card</button></div>`;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
for (const [n, body] of Object.entries(shots)) {
  fs.writeFileSync(`${n}.html`, `<!doctype html><meta charset=utf-8><style>${base}body{background-image:url(../plate/${n}.png)}</style><body>${body}`);
  await p.goto(`file://${process.cwd()}/${n}.html`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${n}.png` });
}
await b.close();
