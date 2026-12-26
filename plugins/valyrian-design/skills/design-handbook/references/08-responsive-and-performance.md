# 8. Responsive design and performance

## In short

- Compose the phone layout first, as its own picture. "It stacks" is not a composition. Decide what leads, what is cropped, what goes and what gets *larger*.
- Let sizes flow with `clamp()` and `rem`. Keep each maximum at or under 2.5 times its minimum, and test 200% zoom.
- Use viewport queries for the page frame and **container queries** for components.
- Choose breakpoints where the content breaks, not at device names. Test 320, 390, 768, 1024, 1440 and 2560 px.
- Every image: `width`, `height`, `srcset` and an honest `sizes`. Lazy-load what is below the first screen. Never lazy-load the main image.
- Fonts: WOFF2, self-hosted, subset, one or two files, with a size-matched fallback.
- Targets at the 75th percentile of real visits: **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1**.
- Set a budget before designing. A starting point for a content page: 150 KB of compressed script, 100 KB of fonts, 200 KB for the main image.
- Content and main tasks work before JavaScript arrives.

## The problem

A bicycle workshop orders a new site. (Halden Cycles is fictional, as are its bikes.) On the designer's 27-inch screen it is superb: a wide photograph, a headline across half of it, prices in a column on the right.

On a phone in the street, the wide photograph has become a thin strip in which the bike is the size of a coin. The headline takes six lines. The prices, once on the right, are now 2,400 px down. And this arrives after seven seconds, because the phone downloaded the same 3 MB photograph as the large screen. As the visitor reaches for "Book a repair", a font arrives, the text moves, and they press "Careers".

Those are two subjects, layout and speed, with one cause: the design was made for the maker's situation. The people using it have small screens, slow processors, weak signals and one free thumb. Speed is not a technical matter for later. Every large image, extra typeface and scroll effect is a design decision with a price, paid by the visitor.

## 1. Phone-first composition

A phone is not a narrow desktop. Four things change together:

- **One thing at a time.** Order replaces position. Whatever comes first *is* the emphasis.
- **Tall instead of wide.** A wide photo becomes small, a tall one becomes powerful.
- **Fingers, not a pointer.** No hover, larger targets, thumbs near the bottom.
- **Interruption.** Short visits, outdoors, half attention.

So write the phone version as a decision for each section:

| Section | Desktop | Phone |
|---|---|---|
| Opening | Wide photo of the workshop, headline over the left | Tall crop of hands on a wheel. Headline *below* it, larger relative to the screen |
| Prices | Three columns to compare | One list: job, price, time. Text, not cards |
| Reviews | Three side by side | The strongest one. Others behind a link |
| Book button | At the end of the opening | In the first screen, and again after prices |
| Map | Large interactive map | Address, opening hours, "Get directions" |

Here is the difference as a sketch:

```
  Stacked (what falls out)        Composed (what was decided)
 +--------------------+          +--------------------+
 | [thin wide photo]  |          | Bike broken?       |
 | We keep the city   |          | Ready by Friday.   |
 | rolling with       |          | +----------------+ |
 | expert care for    |          | |   tall crop:   | |
 | every kind of      |          | |   hands, wheel | |
 | bicycle            |          | |                | |
 | [button] [button]  |          | +----------------+ |
 | (prices 2400px     |          | Puncture £12  1 hr |
 |  further down)     |          | [ Book a repair ]  |
 +--------------------+          +--------------------+
```

Start the CSS with the phone version and add to it as space appears. The reason is practical. The one-column page is the simplest, so the base rules are few, and every query *adds* something. Written the other way, each query must undo what came before.

**Large screens deserve composition too.** At 2560 px, a page capped at 1200 px floats in emptiness. Let some parts grow, such as photographs, display type and the outer grid, while paragraphs keep a readable width of about 60 to 70 characters.

## 2. Fluid systems

### Fluid type, with the arithmetic

Classic responsive design jumps at each breakpoint. **Fluid** sizes slide between a minimum and a maximum. The CSS tool is `clamp(minimum, preferred, maximum)`.

Say the headline should be 40 px on a 360 px screen and 96 px on a 1440 px screen. Two points make a line:

```
slope      = (96 − 40) / (1440 − 360) = 56 / 1080 = 0.05185  -> 5.185vw
intercept  = 40 − 0.05185 × 360       = 21.33 px             -> 1.333rem

font-size: clamp(2.5rem, 1.333rem + 5.185vw, 6rem);

check at 1440:  21.33 + 74.67 = 96   correct
```

Why the `rem` part matters: a size made only of `vw` ignores the reader's zoom and text settings. Mixing in `rem` lets text respond to them. The size ratio matters too. When a browser zooms in, the viewport in CSS pixels shrinks, so fluid text grows less than expected. Arithmetic shows that keeping the maximum within 2.5 times the minimum still lets text reach double its size in browsers that zoom to 500%. Here 96 / 40 = 2.4. Test it anyway.

### Fluid space

Do the same with space, in a few named steps:

```css
:root {
  --text: clamp(1rem, 0.902rem + 0.435vw, 1.25rem);      /* 16 to 20px, 360 to 1280 */
  --display: clamp(2.5rem, 1.333rem + 5.185vw, 6rem);    /* 40 to 96px, 360 to 1440 */
  --gap: clamp(1rem, 0.5rem + 2vw, 2.5rem);
  --section: clamp(3.5rem, 2rem + 7vw, 9rem);
  --edge: clamp(1rem, 4vw, 4rem);
}
body { margin: 0; font-size: var(--text); line-height: 1.55; }
h1 { margin: 0; font-size: var(--display); line-height: 1; text-wrap: balance; }
.page { padding-inline: max(var(--edge), env(safe-area-inset-left)) max(var(--edge), env(safe-area-inset-right)); }
.page > section { padding-block: var(--section); }
p { max-width: 52ch; }
```

### Grids that need no queries

Many layouts can work out their own columns. Read this as "as many columns as fit, none narrower than 16rem, or than the container if that is smaller":

```css
.grid { display: grid; gap: var(--gap); grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.grid > * { min-width: 0; } /* Lets long words wrap instead of forcing the column wider. */
```

The inner `min(100%, 16rem)` is the part people forget. Without it, a container narrower than 16rem overflows.

### Breakpoints

Widen the window slowly from 320 px. When a line becomes too long, or a gap looks empty, add a breakpoint *there*. Two or three for the page frame is usual. Express them in `rem`, so that a reader with large text gets the roomier layout they need.

Two warnings. Use `100svh` or `100dvh` rather than `100vh` for full-height phone sections, because `vh` can include the area under the browser's toolbar. And check a phone held sideways: a sticky header and a sticky footer can leave a slit between them.

## 3. Container queries

A viewport query asks, "How wide is the *window*?" A component rarely cares. The same bike card may sit in a wide main column, a narrow sidebar and a dialog. A **container query** asks, "How wide is the box I am in?"

```html
<div class="bike-slot">
  <article class="bike">
    <div class="bike__picture" aria-hidden="true"></div>
    <div>
      <h3>Tarn 3, reconditioned</h3>
      <p>Steel frame, new brakes and chain. Fits riders from 165 to 180 cm.</p>
      <p><strong>£240</strong></p>
    </div>
  </article>
</div>
```

```css
.bike-slot { container: bike / inline-size; }
.bike { display: grid; gap: 1rem; }
.bike__picture { aspect-ratio: 4 / 3; background: #b9c8c2; }
.bike h3 { margin: 0; font-size: clamp(1.125rem, 0.9rem + 2cqi, 1.75rem); }

@container bike (min-width: 30rem) {
  .bike { grid-template-columns: 2fr 3fr; align-items: center; }
}
```

How it works: `container-type: inline-size` (the second half of the shorthand) makes the slot a measurable box. `cqi` is one per cent of its width. The rule has one trap: **an element cannot query itself.** The container must be an ancestor of whatever changes, hence the wrapper. A container also cannot take its width from its contents, so put it where the layout gives it a width.

*Rule of thumb:* page frame, viewport query; anything reusable, container query. They work in all current major browsers. In an old one, the simple one-column card appears, and that is a perfectly good card.

Use **capability** queries for input, not width. A small laptop window has a mouse, and a large tablet has fingers.

```css
@media (hover: hover) and (pointer: fine) {
  .bike:hover h3 { text-decoration: underline; }
}
@media (pointer: coarse) {
  .page :is(button, select) { min-height: 2.75rem; }
}
```

## 4. Images and art direction

Images are usually the heaviest thing on the page and the strongest thing in the design. Two separate problems have two separate tools.

### Same picture, right number of pixels

`srcset` lists the files with their widths. `sizes` tells the browser how wide the picture will *appear*. The browser multiplies by the screen's pixel density and chooses. It must do this before it knows your CSS, which is why you have to say it.

```text
<img
  src="/img/tarn-960.jpg"
  srcset="/img/tarn-480.jpg 480w, /img/tarn-960.jpg 960w, /img/tarn-1600.jpg 1600w"
  sizes="(min-width: 64rem) 33vw, 100vw"
  width="1600" height="1200" loading="lazy" decoding="async"
  alt="Dark green Tarn 3 with drop handlebars, seen from the side">
```

A worked choice: the phone is 390 px wide with density 3, and the picture fills the width. It wants 390 × 3 = 1170 px. The 960 file is a little short and the 1600 file is far more than it needs; the browser may pick either. Offering a 1200 px file fixes this. If you write `sizes="100vw"` for a picture shown at a third of the desktop window, a 1440 px screen downloads *nine times* the pixels it needs. Wrong `sizes` is the commonest image fault, and it is invisible until you measure.

`width` and `height` do not fix the display size. They give the browser the *proportion*, so space is kept and nothing jumps. Pair them with `max-width: 100%; height: auto`.

### Different picture for a different shape

**Art direction** means choosing another crop for another layout. Shrinking a wide scene shrinks its subject. Crop to the subject instead.

```text
<picture>
  <source media="(max-width: 40rem)" type="image/avif" srcset="/img/hands-tall-800.avif" width="800" height="1000">
  <source media="(max-width: 40rem)" srcset="/img/hands-tall-800.jpg" width="800" height="1000">
  <source type="image/avif" srcset="/img/workshop-1200.avif 1200w, /img/workshop-2000.avif 2000w" sizes="100vw">
  <img src="/img/workshop-1200.jpg" srcset="/img/workshop-1200.jpg 1200w, /img/workshop-2000.jpg 2000w" sizes="100vw"
       width="2000" height="1125" fetchpriority="high" alt="Two mechanics truing a wheel at a long bench">
</picture>
```

The first matching `source` wins, so order matters. There is one `alt` for all crops, so it must be true for each.

When you brief photographs, ask for both shapes at the shoot. If only one exists, choose the crop yourself with `object-fit: cover` and `object-position`, and look at the result on a phone. Do not trust "centre".

**Formats.** AVIF or WebP for photographs, with a JPEG fallback; SVG for logos and diagrams; PNG only for sharp-edged raster with transparency. For short loops, use a silent video, not a GIF, and provide a pause button.

## 5. Fonts

A font file arrives after the text it draws. Until then the browser either hides the words or uses a fallback. `font-display: swap` shows the fallback at once, which is right for reading. But if the two fonts have different widths, lines wrap differently and the page jumps at the swap.

So *tune the fallback* until it takes the same space:

```css
@font-face {
  font-family: "Figtree";
  src: url("../../design-library/fonts/figtree.woff2") format("woff2");
  font-weight: 300 900;
  font-display: swap;
}
@font-face {
  font-family: "Figtree fallback";
  src: local("Arial"), local("Liberation Sans");
  size-adjust: 100.2%;      /* Figtree's average width compared with Arial */
  ascent-override: 94.8%;   /* Figtree's ascent, divided by size-adjust */
  descent-override: 25%;
  line-gap-override: 0%;
}
body { font-family: "Figtree", "Figtree fallback", system-ui, sans-serif; }
```

We measured those values from the two font files using ordinary English text. They belong to that pair at regular weight. Other fonts need their own; frameworks and small tools can compute them.

The rest is short:

- WOFF2 only. **Subset**: keep the characters you use, including accents and currency signs. Names will contain letters you did not expect.
- One **variable font** (a single file holding many weights) can replace four files.
- Preload one file at most: the one the first screen needs. `<link rel="preload" href="/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>`. The `crossorigin` is needed even on your own domain, or the file is fetched twice.
- Host them yourself. It saves a connection to another server and avoids sending visitors' addresses there.
- The fastest font is one you do not send. System fonts are a respectable choice for a tool.

## 6. Core Web Vitals

These are three measurements, defined by Google, that stand for three feelings. A page is "good" when at least 75% of real visits meet the target.

| Name | Question | Good | Poor |
|---|---|---|---|
| **LCP**, Largest Contentful Paint | When did the main thing appear? | ≤ 2.5 s | > 4 s |
| **INP**, Interaction to Next Paint | How soon does the screen react when I press? | ≤ 200 ms | > 500 ms |
| **CLS**, Cumulative Layout Shift | Did things move under my finger? | ≤ 0.1 | > 0.25 |

The 75th percentile is chosen so that the number describes most people, slow phones included. Your own fast laptop is one visit, and not a typical one.

### LCP: follow the chain

The time splits into four parts. Find the longest before you fix anything.

```
request | server reply | wait to find it | download it | wait to draw it | LCP
          (TTFB)         (load delay)      (load time)   (render delay)
```

An envelope calculation for a slow mobile connection of 1.6 megabits per second, with 150 ms per round trip:

```
connect and first request, 4 round trips      600 ms
server thinks                                 200 ms
20 KB of HTML                                 100 ms
request the image                             150 ms
200 KB image  (1.6 megabits / 1.6 per second) 1000 ms
                                              -------
                                              2050 ms   inside 2.5 s, just
```

Replace the image with one of 600 KB and it becomes about 4 seconds. That is how a design decision, "full-screen photograph, high quality", becomes a measurement. Real networks are messier, but the scale is right.

*By cause:*

- **Slow server reply:** cache pages, serve from near the visitor.
- **Found late:** put the image in the HTML as `<img>`, not as a CSS background or script-inserted element. Add `fetchpriority="high"`. Never `loading="lazy"` on it.
- **Heavy:** better format, smaller dimensions, tighter crop.
- **Drawn late:** less CSS and script in front of it; no fade-in on the opening. An entrance animation from `opacity: 0` can postpone the very moment you are measured on, and the visitor's too.

If the largest thing is a headline in a font that is already usable, LCP can be very fast. Strong typography is the cheapest dramatic opening there is.

### INP: free the main thread

The browser's **main thread** runs your script, works out layout and answers taps, one job at a time. A tap during a 400 ms job waits for it. INP counts the wait, your handler and the drawing that follows.

React first, then do the heavy part after the browser has had a chance to draw:

```js
const pause = () => globalThis.scheduler?.yield?.() ?? new Promise((done) => setTimeout(done));

async function inPieces(items, work, budget = 40) {
  let start = performance.now();
  for (const item of items) {
    work(item);
    if (performance.now() - start < budget) continue;
    await pause();             // Taps and drawing get their turn here.
    start = performance.now();
  }
}
```

Bigger wins usually come from sending less script, avoiding thousands of elements in one update, and removing third-party tags. Ask of each tag: who reads this data, and when did they last read it?

### CLS: reserve the space

The score multiplies how much of the screen moved by how far. Movement caused directly by a tap (within half a second) does not count. The usual causes are images without dimensions, late fonts, banners inserted at the top and adverts of unknown height. Repairs: `width` and `height`; a tuned fallback; put notices over the page or keep their space; `min-height` for late content. Animate `transform` and `opacity`, never `top` or `height`.

## 7. Budgets

A **budget** is a limit agreed before the work begins. It changes the conversation from "is this slow?" to "what shall we remove to fit this in?"

These are house starting points, not standards. Sizes are as sent over the network, compressed.

| Page | Script | Fonts | Main image | Total, first view |
|---|---|---|---|---|
| Article, portfolio | 50 KB | 100 KB | 200 KB | 500 KB |
| Marketing, shop | 150 KB | 100 KB | 200 KB | 800 KB |
| App, after sign-in | 300 KB | 60 KB | none | 600 KB, then cached |

Script is dearer than images of the same size. A 200 KB image is decoded and drawn. 200 KB of script must be unpacked, compiled and run on the main thread, and cheap phones do that several times slower than your laptop.

Spend on purpose. If the signature moment is a WebGL scene, take its 150 KB from somewhere: no carousel library, one font, a still image first and the scene loaded after the page is usable.

## 8. Measuring

There are two kinds of data, and you need both. **Lab** data comes from one controlled test. It is repeatable and good for finding causes. **Field** data comes from real visitors. It is the truth, and slow to arrive.

1. **While building:** browser developer tools, Performance panel, CPU slowed 4 times, network "Slow 4G", cache off. Run Lighthouse three to five times and take the middle result, because single runs vary.
2. **On a real, cheap phone.** Nothing else shows heat, heavy scrolling and thumb reach.
3. **After release:** Google's Chrome UX Report and Search Console if you have enough visitors, or the small open-source `web-vitals` library sending numbers to your own server. Lab tools cannot measure INP on a page nobody touches; they report Total Blocking Time as a stand-in.

Paste this in the console to see *which* element is responsible. It is a debugging aid; use the library for reporting.

```js
const watch = (type, show, options = {}) =>
  new PerformanceObserver((list) => list.getEntries().forEach(show)).observe({ type, buffered: true, ...options });

watch('largest-contentful-paint', (e) => console.log('LCP candidate', Math.round(e.startTime), 'ms', e.element, e.url));
watch('layout-shift', (e) => {
  if (!e.hadRecentInput) console.log('Shift', e.value.toFixed(4), e.sources.map((s) => s.node));
});
watch('event', (e) => {
  if (e.interactionId) console.log('Slow', e.name, Math.round(e.duration), 'ms', e.target);
}, { durationThreshold: 104 });
```

## 9. Progressive enhancement

**Progressive enhancement** means building in layers, each of which works without the next: HTML gives content and function, CSS gives form, JavaScript gives speed and comfort. This is not mainly for people who switch JavaScript off. Everyone is without JavaScript until it has loaded, and some requests fail in lifts and tunnels.

Here a filter works as a plain form. The script then makes it instant.

```html
<form id="filter" action="/bikes" method="get">
  <label for="size">Rider height</label>
  <select id="size" name="size">
    <option value="">Any</option>
    <option value="s">Under 165 cm</option>
    <option value="m">165 to 180 cm</option>
  </select>
  <button type="submit">Show bikes</button>
</form>
<div id="results"><p role="status">9 bikes</p></div>
```

```js
const filter = document.querySelector('#filter');

async function show(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.status);
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    document.querySelector('#results').replaceChildren(...page.querySelector('#results').childNodes);
    return true;
  } catch {
    location.assign(url); // Fall back to an ordinary page load.
    return false;
  }
}

filter.addEventListener('submit', async (event) => {
  event.preventDefault();
  const url = new URL(filter.action);
  url.search = new URLSearchParams(new FormData(filter));
  if (await show(url)) history.pushState(null, '', url);
});
addEventListener('popstate', () => {
  filter.size.value = new URLSearchParams(location.search).get('size') ?? '';
  show(location.href);
});
```

The server has one page and no separate data service. The address stays shareable. If anything fails, the browser does what it has always done.

For scroll effects the same principle reads: **the finished state is the default**, and hiding things before they animate belongs behind both a motion query and a support test.

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
    @keyframes reveal { from { opacity: 0.2; transform: translateY(2rem); } }
  }
}
```

## Common mistakes

- **Hiding instead of deciding.** `display: none` on phones still downloads much of what it hides. If phones do not need it, ask whether anyone does.
- **`overflow-x: hidden` on `body`** to silence sideways scrolling. It hides the symptom, cuts content and can break `position: sticky`. Find the wide element: `[...document.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth)`.
- **Testing by dragging a desktop window.** You miss touch, toolbars, keyboards and slow processors.
- **Lazy-loading everything,** including the main image.
- **Preloading everything.** If all is urgent, nothing is.
- **Chasing a Lighthouse score of 100** while real visitors wait on a slow search.
- **A loading screen for a site.** It turns a delay into a feature.

## Exercises

**1.** Write a `clamp()` for a heading of 24 px at 400 px wide and 48 px at 1200 px.

*Answer:* Slope 24 / 800 = 0.03, so 3vw. Intercept 24 − 12 = 12 px, so 0.75rem. `clamp(1.5rem, 0.75rem + 3vw, 3rem)`. The ratio is 2, within 2.5.

**2.** A card grid uses `@media (min-width: 60rem)` to put pictures beside text. In the sidebar it looks crushed on desktop. Why, and what do you do?

*Answer:* The window is wide, but the sidebar is not. Make each slot a container and use `@container (min-width: 30rem)`.

**3.** LCP is 4.1 s: reply 0.4, load delay 2.3, load time 0.9, render delay 0.5. What is first?

*Answer:* The load delay. The browser learns about the image too late, so it is probably a CSS background, lazy, or put in by script. Move it into the HTML with `fetchpriority="high"`. Compressing the image attacks only the 0.9.

**4.** The client wants an autoplaying 12 MB background video on the first screen. Propose something.

*Answer:* A strong still as the main image, in two crops. After the page is usable, on a good connection, and if reduced motion is not requested, load a silent loop of about 1 to 2 MB of six seconds or so, with a pause button. Compare the two on a phone. Often the still wins.

## Checklist

- [ ] Each section has a written phone decision, not "stacks".
- [ ] No sideways scrolling at 320 px. Looks composed at 390, 768, 1440 and 2560.
- [ ] Fluid sizes include `rem`, keep within 2.5 times, and pass 200% zoom.
- [ ] Reusable components respond to their container.
- [ ] Nothing depends on hover.
- [ ] Images have dimensions, correct `sizes`, a modern format and a phone crop where needed.
- [ ] The main image is in the HTML, not lazy, high priority.
- [ ] One or two subset WOFF2 files, tuned fallback, at most one preload.
- [ ] A budget is written, and the page is inside it.
- [ ] LCP, CLS and blocking time measured on a slowed device; INP planned for real visitors.
- [ ] With JavaScript blocked, content is readable and the main task possible.

## Sources

"Opened" means the text was read for this chapter. "Summary" means only an extract was read. The code is original and was run in Chromium.

- [GoogleChrome, web-vitals library](https://github.com/GoogleChrome/web-vitals/tree/main/src): thresholds. Opened for the project's research notes.
- [web.dev, Web Vitals](https://web.dev/articles/vitals). An older copy was opened in its source repository.
- [Chrome, LCP breakdown](https://developer.chrome.com/docs/performance/insights/lcp-breakdown). Summary.
- [web.dev, Best practices for fonts](https://web.dev/articles/font-best-practices). Opened in its source repository.
- MDN: [container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries), [clamp()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/clamp), [size-adjust](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/size-adjust), [img](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img). Fetched from its source repository; img and size-adjust consulted.
- [WCAG 1.4.4 Resize text](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/resize-text.html) and [1.4.10 Reflow](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/reflow.html). Opened for the project's research notes.
- [Smashing Magazine, fluid type and accessibility](https://smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type): the 2.5 times arithmetic. Summary.
- [Vercel, Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines). Opened.
