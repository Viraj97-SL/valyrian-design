# 17. The modern web toolkit

## In short

- Much of what once needed a library is now in the browser. Try HTML and CSS first, then a few lines of script.
- Choose a feature by the **design problem** it solves, not because it is new.
- Build the plain page first. Add the feature on top, so a browser without it still shows a finished page.
- Test for the feature (`@supports`, `if ('x' in y)`), never for the browser's name.
- "Baseline" means every core browser's current version has it. Your visitors may not have the current version.
- Safe to use freely: `<dialog>`, container queries, `:has()`, `linear()`, `oklch()`, variable fonts.
- Recent, so keep a real fallback: scroll-driven animations, view transitions between pages, anchor positioning.
- Not everywhere yet: WebGPU, `text-wrap: pretty`, `interpolate-size`.

## The problem

A shop page needs a menu, a "quick look" window, a tooltip, cards that rearrange themselves and a picture that reacts to scrolling. For years the usual answer was a stack of libraries. Each one added download time, code to keep up to date and new ways to break. Many rebuilt things badly: windows that keyboards could not leave, menus that ignored the Escape key.

Browsers now do most of these jobs. The built-in version is usually smaller, smoother and more accessible. The catch is that not every visitor has a browser new enough. So the skill is not "use the new thing". It is "use the new thing so that nothing breaks without it".

## Theory from zero

### Three layers

A web page is built from **HTML** (what things are), **CSS** (how they look) and **JavaScript** (what happens when). A browser skips CSS it does not understand and carries on. That single rule makes safe adoption possible:

```css
.title {
  color: #7a3b12;                 /* everyone */
  color: oklch(0.46 0.11 50);     /* browsers that know oklch() use this instead */
}
```

This is **progressive enhancement**: start with something that works everywhere, then improve it for those who can receive more.

### Feature detection

When the old and new versions differ in more than one line, ask the browser first.

```css
@supports (animation-timeline: view()) { /* only if understood */ }
```

```js
if (document.startViewTransition) { /* only if it exists */ }
```

### Reading browser support

Support data is kept in two open projects: [browser-compat-data](https://github.com/mdn/browser-compat-data), which lists the version that added each feature, and [web-features](https://github.com/web-platform-dx/web-features), which groups them and records **Baseline**:

| Label | Meaning |
|---|---|
| Limited availability | At least one core browser lacks it |
| Baseline, newly available | All core browsers have it in a recent version |
| Baseline, widely available | It has been in all of them for 30 months |

The core browsers are Chrome, Edge, Firefox and Safari, on desktop and phone.

**Every support line in this chapter was read on 26 December 2026** from browser-compat-data 8.1.14 and web-features 3.51.0, using the npm packages those projects publish. Versions are the first with support. They date quickly, so check again before you rely on one.

## 1. Scroll-driven animations

**Design problem.** A long article gives no sense of how far you have come. Or a drawing should assemble at the reader's own pace, forwards and backwards.

**Theory.** An animation normally runs on time. Here it runs on *scroll position*. `scroll()` follows the whole scroll. `view()` follows one element as it crosses the window.

```html
<style>
  body { margin: 0; font: 1.125rem/1.6 system-ui, sans-serif; }
  .progress { position: fixed; inset: 0 0 auto; height: 6px; background: #8a4f1d;
              transform-origin: left; display: none; }
  @supports (animation-timeline: scroll()) {
    @media (prefers-reduced-motion: no-preference) {
      .progress { display: block; animation: grow linear both; animation-timeline: scroll(root); }
    }
  }
  @keyframes grow { from { transform: scaleX(0); } }
  article { max-width: 34rem; margin: auto; padding: 1rem; min-height: 300vh; }
</style>
<div class="progress" aria-hidden="true"></div>
<article><h1>How a bell is cast</h1><p>A long story goes here.</p></article>
```

Put `animation-timeline` **after** the `animation` shorthand, or the shorthand resets it.

**Fallback.** No bar. The browser's own scrollbar already shows position, so nothing is lost. [Chapter 10](10-motion-and-scroll.md) covers pinned scenes and `view()` ranges.

**Support.** Chrome and Edge 115, Firefox 159, Safari 26. Baseline, newly available since 27 October 2026.

## 2. View transitions

**Design problem.** A list re-sorts, or a filter is applied, and everything jumps. The reader cannot tell what moved where.

**Theory.** The browser takes a picture of the old state, you change the page, and it animates to the new one. Elements that share a `view-transition-name` before and after travel from one place to the other.

```html
<style>
  ul { display: grid; gap: .5rem; padding: 0; list-style: none; max-width: 20rem; }
  li { padding: 1rem; background: #e7e2da; view-transition-name: match-element;
       view-transition-class: row; }
  ::view-transition-group(.row) { animation-duration: 250ms; }
</style>
<button type="button" id="sort">Sort by price</button>
<ul id="list">
  <li data-price="34">Stoneware jug, £34 (sample)</li>
  <li data-price="12">Ash spoon, £12 (sample)</li>
  <li data-price="58">Linen throw, £58 (sample)</li>
</ul>
<script>
  const list = document.querySelector('#list');
  document.querySelector('#sort').addEventListener('click', () => {
    const update = () => list.append(...[...list.children]
      .sort((a, b) => a.dataset.price - b.dataset.price));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || still) return update();
    document.startViewTransition(update);
  });
</script>
```

Between two pages of the same site, no script is needed. Put this in the CSS of **both** pages:

```css
@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
}
```

**Fallback.** The list sorts at once. Pages load as normal. Never put the real work only inside the transition.

**Support.** Within a page: Chrome and Edge 111, Firefox 144, Safari 18. Baseline since 14 October 2025. Between pages: Chrome and Edge 126, Firefox 162, Safari 18.2. Baseline since 8 December 2026. `match-element`, which names each item for you: Chrome and Edge 137, Firefox 144, Safari 18.4. Where it is missing the list crossfades instead of sliding.

## 3. Entry and exit with `@starting-style`

**Design problem.** A message that was hidden cannot fade in, because it had no earlier appearance to fade from. On closing, `display: none` removes it before any fade can be seen.

**Theory.** `@starting-style` states what an element looks like just before its first appearance. `transition-behavior: allow-discrete` lets `display` wait until the other transitions finish.

```html
<style>
  .note { padding: 1rem; background: #1b2422; color: #f4f1ea; max-width: 18rem;
          opacity: 1; translate: 0 0;
          transition: opacity .2s, translate .2s, display .2s allow-discrete; }
  .note[hidden] { display: none; opacity: 0; translate: 0 8px; }
  @starting-style { .note { opacity: 0; translate: 0 8px; } }
  @media (prefers-reduced-motion: reduce) { .note { transition: none; } }
</style>
<button type="button" id="save">Save</button>
<p class="note" id="note" role="status" hidden>Saved.</p>
<script>
  const note = document.querySelector('#note');
  document.querySelector('#save').addEventListener('click', () => {
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 4000);
  });
</script>
```

A real product should put the live region on a wrapper that is always present, because some screen readers miss a region that appears together with its text.

**Fallback.** The message appears and disappears at once.

**Support.** Chrome and Edge 117, Firefox 129, Safari 17.5. Baseline since 6 August 2024. Firefox 129 does not animate `display` itself, so the exit there is instant.

## 4. `popover` and `<dialog>`

**Design problem.** Menus, tips and windows must sit above the page, close on Escape and return the keyboard to where it was. Hand-built versions often get one of these wrong.

**Theory.** There are two kinds of overlay.

| | `popover` | `<dialog>` opened as modal |
|---|---|---|
| Rest of the page | Still usable | Blocked |
| Closes on outside click | Yes (`popover="auto"`) | Only with `closedby="any"` |
| Closes on Escape | Yes | Yes |
| Use for | Menus, pickers, hints | A decision that cannot wait |

Both open in the **top layer**, above everything else, so `z-index` fights end.

```html
<style>
  [popover], dialog { border: 1px solid #555; padding: 1rem; max-width: 18rem; }
  dialog::backdrop { background: rgb(0 0 0 / .5); }
</style>

<button type="button" popovertarget="care">Care notes</button>
<div id="care" popover>Wash by hand. Dry upright.</div>

<button type="button" id="open">Remove item</button>
<dialog id="confirm" aria-labelledby="q">
  <p id="q">Remove the jug from your basket?</p>
  <form method="dialog">
    <button value="keep" autofocus>Keep it</button>
    <button value="remove">Remove</button>
  </form>
</dialog>
<script>
  const dialog = document.querySelector('#confirm');
  document.querySelector('#open').addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('close', () => { document.body.dataset.answer = dialog.returnValue; });
</script>
```

The popover needs **no script**. `<form method="dialog">` closes the dialog and records which button was pressed. The safe choice has the focus.

Newer browsers can open a dialog with no script too: `<button command="show-modal" commandfor="confirm">`. Until your audience has it, keep the script.

**Fallback.** `<dialog>` is old enough to rely on. In a browser without `popover`, the care notes show as ordinary text in the page, which is acceptable for notes. For a menu, add a polyfill or keep the links visible.

**Support.** `<dialog>`: Chrome 37, Edge 79, Firefox 98, Safari 15.4. Widely available. `popover`: Chrome and Edge 116, Firefox 125, Safari 17 (18.3 on iPhone and iPad for the whole feature). Baseline since 27 January 2025. `command` and `commandfor`: Chrome and Edge 135, Firefox 144, Safari 26.2. Baseline since 12 December 2025. `closedby`: Chrome and Edge 134, Firefox 141, Safari 27.3. Baseline since 14 December 2026.

## 5. Anchor positioning

**Design problem.** A hint should sit beside its button, and move to the other side when there is no room. Scripts that measured this had to run again on every scroll and resize.

**Theory.** One element is the **anchor**. Another is positioned against it. `position-area` picks a cell of an imaginary 3 by 3 grid around the anchor. `position-try-fallbacks` lists what to try if it would overflow.

```html
<style>
  .why { anchor-name: --why; margin: 40vh 0 0 1rem; }
  .tip { max-width: 14rem; padding: .75rem; border: 1px solid #555; }
  @supports (position-area: bottom) {
    .tip { position: fixed; inset: auto; margin: 6px;
           position-anchor: --why; position-area: bottom span-right;
           position-try-fallbacks: flip-block, flip-inline; }
  }
</style>
<button type="button" class="why" popovertarget="tip">Why this price?</button>
<div class="tip" id="tip" popover>Thrown and glazed by one person. Sample text.</div>
```

Declare `position-anchor` yourself. Its starting value has changed between browser releases, so do not rely on it.

**Fallback.** The popover appears in the middle of the screen, which is its normal place. Readable, only less connected.

**Support.** Chrome, Edge, Firefox and Safari gained the parts at different times: `anchor-name` in Chrome and Edge 125, Firefox 147 and Safari 26. web-features counts the whole feature as Baseline since 8 December 2026, at Chrome and Edge 157, Firefox 162 and Safari 27. Treat it as new.

## 6. Container queries

**Design problem.** A card looks right in the wide column and crushed in the sidebar. A media query cannot help, because it only knows the width of the window.

**Theory.** Ask how wide the **card's home** is. Mark the home as a container, then query it.

```html
<style>
  .slot { container-type: inline-size; max-width: 100%; }
  .card { display: grid; gap: 1rem; padding: 1rem; background: #e7e2da; }
  .card .picture { aspect-ratio: 4 / 3; background: #8a4f1d; }
  .card h3 { margin: 0; font-size: clamp(1.1rem, 6cqi, 2rem); }
  @container (min-width: 28rem) {
    .card { grid-template-columns: 2fr 3fr; align-items: center; }
  }
</style>
<div class="slot" style="width: 40rem">
  <article class="card"><div class="picture"></div><h3>Stoneware jug</h3></article>
</div>
<div class="slot" style="width: 16rem">
  <article class="card"><div class="picture"></div><h3>Stoneware jug</h3></article>
</div>
```

`cqi` is 1% of the container's inline size. The `clamp()` keeps type readable at both ends and when zoomed.

A container cannot size itself from its own children in the queried direction. That is why the query goes on a wrapper, not on the card.

**Fallback.** The stacked card, which is already correct for narrow places.

**Support.** Chrome and Edge 105, Firefox 110, Safari 16. Widely available. Querying a custom property, `@container style(--tone: dark)`, is newer: Chrome and Edge 111, Firefox 151, Safari 18.

## 7. `:has()`

**Design problem.** You want to style a whole field, card or page because of something *inside* it. CSS could only look downwards, so scripts added classes.

**Theory.** `A:has(B)` means "an A that contains B".

```html
<style>
  .choice { display: flex; gap: .5rem; padding: 1rem; margin: .5rem 0;
            border: 2px solid #777; max-width: 18rem; }
  .choice:has(:checked) { border-color: #1d5c46; background: #e2efe8; }
  .choice:has(:focus-visible) { outline: 3px solid #1d4ed8; outline-offset: 2px; }
</style>
<fieldset>
  <legend>Delivery</legend>
  <label class="choice"><input type="radio" name="d" value="post" checked> Post, £4 (sample)</label>
  <label class="choice"><input type="radio" name="d" value="collect"> Collect, free</label>
</fieldset>
```

The radio button stays visible. Colour is not the only sign of choice.

**Fallback.** The radio buttons still show the choice. Write `:has()` rules on their own: in a list of selectors, one a browser does not understand throws away the whole rule.

**Support.** Chrome and Edge 105, Firefox 121, Safari 15.4. Widely available.

## 8. `linear()` springs

**Design problem.** A `cubic-bezier` curve can overshoot once, but it cannot wobble and settle the way a physical thing does.

**Theory.** `linear()` joins a list of points with straight lines. With enough points it can draw any curve, including a sampled spring. [Chapter 10](10-motion-and-scroll.md) derives the numbers from stiffness and damping.

```html
<style>
  .add { padding: .75rem 1.25rem; }
  .badge { display: inline-block; min-width: 1.5rem; text-align: center; background: #8a4f1d;
           color: #fff; border-radius: 1rem; scale: 1; }
  .badge.pop { scale: 1.35; }
  @media (prefers-reduced-motion: no-preference) {
    .badge {
      transition: scale 250ms ease-out;   /* fallback */
      transition: scale 396ms linear(0, .12, .37, .63, .84, .98, 1.054, 1.079,
        1.075, 1.057, 1.035, 1.017, 1.004, .997, .994, .994, 1);
    }
  }
</style>
<button type="button" class="add">Add to basket</button>
<span class="badge" role="status">0</span>
<script>
  const badge = document.querySelector('.badge');
  document.querySelector('.add').addEventListener('click', () => {
    badge.textContent = Number(badge.textContent) + 1;
    badge.classList.add('pop');
    setTimeout(() => badge.classList.remove('pop'), 200);
  });
</script>
```

**Fallback.** The first `transition` line, a plain ease-out.

**Support.** Chrome and Edge 113, Firefox 112, Safari 17.2. Widely available.

## 9. `text-wrap`

**Design problem.** A headline breaks with one word alone on the last line, or one long line above a short stub.

**Theory.** `balance` evens out line lengths in short blocks. `pretty` asks the browser to spend more effort on paragraphs, mainly to avoid poor last lines. What "pretty" does differs between browsers.

```html
<style>
  h2 { font: 600 2rem/1.1 system-ui, sans-serif; max-width: 20rem; text-wrap: balance; }
  p  { max-width: 30rem; text-wrap: pretty; }
</style>
<h2>Bronze bells cast in one pour by two people in a shed</h2>
<p>We weigh the metal, warm the mould and pour once. If it fails, we break it up and start again the next week.</p>
```

Use `balance` on headings only. MDN gives the limit as six lines or fewer in Chromium and ten or fewer in Firefox. Never insert `<br>` to fix a line: it breaks at other widths.

**Fallback.** Ordinary wrapping.

**Support.** `balance`: Chrome and Edge 114, Firefox 121, Safari 17.5. Widely available since 13 November 2026. `pretty`: Chrome and Edge 117, Safari 26, not Firefox. Limited availability.

## 10. Colour functions and wide gamut

**Design problem.** Making a hover shade, a tint and a border for each brand colour by hand drifts out of tune. And many screens can show stronger colours than the old sRGB range allows.

**Theory.** `oklch()` describes a colour by lightness, chroma and hue ([chapter 3](03-colour.md)). `color-mix()` blends two colours. **Relative colour** takes one colour and changes a part of it. `light-dark()` picks by colour scheme. A **gamut** is the range a screen can show. Display P3 is wider than sRGB.

```html
<style>
  :root {
    color-scheme: light dark;
    --brand: oklch(0.52 0.13 45);
    --brand-strong: oklch(from var(--brand) calc(l - 0.1) c h);
    --brand-tint: color-mix(in oklch, var(--brand) 15%, white);
  }
  @media (color-gamut: p3) { :root { --brand: oklch(0.55 0.17 45); } }
  body { background: light-dark(#f6f3ee, #171513); color: light-dark(#1b1916, #eee9e2); }
  .buy { padding: .75rem 1.25rem; border: 0; color: #fff; background: var(--brand); }
  .buy:hover { background: var(--brand-strong); }
  .chip { display: inline-block; padding: .5rem; background: var(--brand-tint); color: #1b1916; }
</style>
<button type="button" class="buy">Buy the jug</button>
<span class="chip">In stock (sample)</span>
```

Contrast is not automatic. Check every pair, including the P3 one. Wide gamut suits a few accents, not body text.

**Fallback.** A browser too old for `oklch()` cannot read the custom property, and the declaration becomes invalid *at the time it is used*. A plain `background: #94481c` written on the line before does **not** rescue it. For very old browsers, define hex values first and override the variables inside `@supports (color: oklch(0 0 0))`.

**Support.** `oklch()` and `color-mix()`: Chrome and Edge 111, Firefox 113, Safari 15.4 and 16.2. Widely available. `light-dark()`: Chrome and Edge 123, Firefox 120, Safari 17.5. Widely available since 13 November 2026. Relative colour: Chrome and Edge 125, Firefox 128, Safari 18. Baseline since 16 September 2024.

## 11. Variable fonts

**Design problem.** A design wants several weights and a different shape for large and small sizes. Each as its own file is a lot of downloading.

**Theory.** A variable font holds a range in one file. Each range is an **axis**, such as weight (`wght`) or optical size (`opsz`). Optical size thickens fine details for small text and sharpens them for large. It only works if the font has that axis.

```html
<style>
  @font-face {
    font-family: "Fraunces";
    src: url("fraunces.woff2") format("woff2");
    font-weight: 100 900;
    font-display: swap;
  }
  .display { font: 300 3rem/1.1 "Fraunces", Georgia, serif; font-optical-sizing: auto; }
  .strong  { font: 700 3rem/1.1 "Fraunces", Georgia, serif; }
</style>
<p><span class="display">Stoneware</span></p>
<p><span class="strong">Stoneware</span></p>
```

State the range in `font-weight` inside `@font-face`, or the browser may fake bold. Prefer `font-weight` and `font-optical-sizing` over `font-variation-settings`, which replaces all axes at once when you set one.

One file is not always smaller. If you use a single weight, a static file may weigh less. Compare the sizes. The library's fonts and their licences are in [design-library](../../design-library/SKILL.md).

**Fallback.** `Georgia` while the file loads or if it fails.

**Support.** `font-variation-settings`: Chrome 62, Edge 17, Firefox 62, Safari 11. Widely available.

## 12. WebGPU

**Design problem.** Some effects need thousands or millions of small calculations each frame: a simulation, a heavy 3D product view, or running a model on the visitor's own device.

**Theory.** WebGPU gives a page modern access to the graphics processor, including general computing. It is low level. Most design work should reach it through a 3D library, or not at all. A still photograph or a short video is often better and always cheaper.

```html
<p id="gpu" role="status">Showing the still picture.</p>
<script>
  (async () => {
    if (!navigator.gpu) return;
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return;            // the API exists, but no usable graphics processor
    const device = await adapter.requestDevice();
    document.querySelector('#gpu').textContent = 'WebGPU is ready.';
    device.destroy();
  })().catch(() => {});              // any failure leaves the still picture
</script>
```

Three checks, not one: the API, an adapter, then a device. It also needs a secure page (HTTPS or `localhost`), and a device can be lost later, so watch `device.lost`.

**Fallback.** The still image that was there first.

**Support.** Chrome and Edge 144 on ChromeOS, macOS, Windows and some Linux (113 on fewer systems), Chrome for Android 121, Safari 26. Firefox from 141 in part, on Windows. Limited availability.

## Worked example: one product card, built up in steps

The brief: a card for one jug, with a "quick look". All data is sample data.

1. **Plain.** A picture, a name, a price and a link to the product page. This must be good on its own.
2. **Container query.** The card turns sideways when its column is wide (section 6).
3. **Popover.** "Quick look" opens a popover with no script (section 4).
4. **View transition.** Between the list and the product page, the picture travels (section 2). Two lines of CSS.
5. **Stop.** No parallax, no 3D. Nothing in the brief asked for them.

| Step | If the browser lacks it |
|---|---|
| Container query | Stacked card |
| Popover | The notes show in the page, and the link still works |
| View transition | An ordinary page load |

The order matters. Each step can be removed and the card still sells a jug.

## How to test

1. Open the page in the newest Chrome, then in Firefox and Safari. Automated tools can drive all three engines.
2. Turn on "reduce motion" and repeat.
3. Use only the keyboard: Tab, Enter, Space, Escape.
4. Switch the new feature off by commenting out its block. Is the page still whole?
5. Try 320 px width and 200% zoom.

A check worth keeping in your test suite, using Playwright:

```js
test('the list still sorts without view transitions', async ({ page }) => {
  await page.addInitScript(() => { Document.prototype.startViewTransition = undefined; });
  await page.goto('/shop');
  await page.getByRole('button', { name: 'Sort by price' }).click();
  await expect(page.getByRole('listitem').first()).toContainText('£12');
});
```

## Common mistakes

| You see | Why | Fix |
|---|---|---|
| Content invisible in some browsers | `opacity: 0` in the base style, revealed by the new feature | Visible first, motion inside `@supports` |
| `@supports` passes but it looks wrong | It tests syntax, not whether the whole feature behaves | Test in the real browser |
| A tooltip that only works on hover | Touch screens have no hover | Open on click or focus |
| A dialog for a passing message | Blocking the page for nothing | Inline text or a popover |
| Effects added because they exist | No design problem named | Write the problem first |
| Support copied from an old article | It changed | Read the data again, and write the date |

## Exercises

1. A sidebar card and a main-column card share one component, but the sidebar one is crushed. Which feature, and on which element?
2. A colleague hides a list with `opacity: 0` and fades it in with `view()`. What goes wrong?
3. A cookie notice should not block reading. `<dialog>` with `showModal()` or `popover`?
4. You want a spring on a sheet that people drag with a finger. Is `linear()` enough?

**Answers**

1. A container query. Put `container-type: inline-size` on the card's wrapper.
2. In a browser without scroll timelines the list never appears. Keep it visible in the base style.
3. Neither needs to block. Use a non-modal element in the page. If it floats, `popover="manual"` stays open until dismissed.
4. No. A `linear()` curve cannot take over the finger's speed. Use a library that runs a live spring.

## Checklist

- [ ] Each feature is there to solve a problem you can say in one sentence.
- [ ] The page is complete with the feature switched off.
- [ ] Detection is by feature, not by browser name.
- [ ] Motion respects `prefers-reduced-motion`.
- [ ] Keyboard and focus work in every overlay.
- [ ] Support was checked today, and the date written down.
- [ ] No library remains for a job the browser now does.

## Sources

Background reading, opened in the [mdn/content](https://github.com/mdn/content) repository on 26 December 2026: [`text-wrap-style`](https://github.com/mdn/content/blob/main/files/en-us/web/css/reference/properties/text-wrap-style/index.md) and the [WebGPU API](https://github.com/mdn/content/blob/main/files/en-us/web/api/webgpu_api/index.md).

Support versions and Baseline dates: [browser-compat-data 8.1.14](https://registry.npmjs.org/@mdn/browser-compat-data/-/browser-compat-data-8.1.14.tgz) and [web-features 3.51.0](https://registry.npmjs.org/web-features/-/web-features-3.51.0.tgz), both read on 26 December 2026. The explanations, examples, exercises and checklist are ours. The HTML examples were run in Chromium 159. They were not run in Firefox or Safari.
