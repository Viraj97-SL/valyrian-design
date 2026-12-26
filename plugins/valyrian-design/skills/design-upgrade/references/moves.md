# Moves

Sixteen changes that lift a generic page, strongest and safest first. Each says what to look for, why it reads as generic, what to do, the risk, and when to leave it alone. The code is a sketch of the idea, not something to paste.

## Contents

1 Real pictures, 2 Clear the filler, 3 Opening, 4 Headline, 5 Type, 6 Colour, 7 Lists not cards, 8 Price table, 9 Rhythm, 10 Steps, 11 One tactile piece, 12 Film, 13 Form, 14 Motion, 15 Header and footer, 16 Details

## 1. Real pictures

**Symptom:** emoji, icons in tinted squares, gradient blobs, or nothing to look at.
**Why generic:** every page has the icons; only this business has its objects.
**Do:** show the real thing, large: the material, the tool, the finished job. Four strong pictures beat twelve weak ones. Vary distance: one wide, one macro, one from above.

```html
<!-- before -->
<div class="icon">🔧</div><h3>Expert Mechanics</h3>
<!-- after -->
<picture>
  <source media="(max-width: 700px)" srcset="img/spoke-s.webp">
  <img src="img/spoke.webp" width="1000" height="1000" loading="lazy" alt="A spoke key fitted to a brass nipple on a wheel rim">
</picture>
```

**Risk:** low. Watch page weight and layout shift.
**Not when:** the pictures would be stock, or would pretend to show people, premises or results that are not theirs.

## 2. Clear the filler

**Symptom:** pill badge with a sparkle, "Why Choose Us", "seamless", an eyebrow label on every section, two buttons everywhere.
**Why generic:** it fills the shape of a page without saying anything.
**Do:** delete, or replace with a fact the owner already states.

```html
<!-- before -->
<span class="pill">✨ Now booking for this week</span><h2>Why Choose Us</h2>
<!-- after -->
<h2>We quote before we start</h2>
```

**Risk:** low, but a badge can carry a real notice and a heading can carry a search phrase.
**Not when:** the text is a legal statement, a live notice or a phrase the site ranks for. Ask.

## 3. An opening that shows the subject

**Symptom:** centred headline, subline and two buttons on a gradient.
**Why generic:** it is the default opening; swap the words and it sells anything.
**Do:** one picture fills the screen. Light and frame it so there is a calm area for the words. Words left, one primary action. On phones, give the picture its own framing.

```css
/* before */
.hero { text-align: center; background: linear-gradient(135deg, #667eea, #764ba2); color: #fff }
/* after */
.hero { display: grid; min-height: 100svh }
.hero > * { grid-area: 1 / 1 }
.hero picture img { width: 100%; height: 100%; object-fit: cover }
.hero .words { align-self: center; max-width: 30rem; padding-inline: 5vw }
```

**Risk:** medium. Text over pictures fails contrast easily, and a large picture delays the first view. Leave room in the frame for the header as well as the headline.
**Not when:** people arrive to do a task, such as logging in. Put the task first.

## 4. A headline only this business could write

**Symptom:** "Your trusted partner for X".
**Why generic:** true of every competitor.
**Do:** say the standard, the object or the habit. Keep the trade name of the service in the sentence or just below, for search.

```html
<h1>Your Trusted Partner for <span class="grad">Bike Repair</span></h1>
<h1>Not handed back until it runs true.</h1>
<p>Bike repair and servicing for road, hybrid, cargo and electric-assist bikes.</p>
```

**Risk:** medium: it changes meaning and ranking. Record the old and new in the report.
**Not when:** the owner wrote the line, or it cannot be backed up by how they work.

## 5. Type with contrast

**Symptom:** one system sans in two weights; headings a little bigger than text.
**Why generic:** nothing was chosen.
**Do:** one display face with a shape that suits the subject, one plain face for reading. Make the largest text at least four times the body size on desktop. Tighten large headings, give text room, use tabular numbers for prices.

```css
body { font: 400 1.0625rem/1.6 "Text", system-ui, sans-serif }
h1 { font: 800 clamp(3rem, 8vw, 7.5rem)/.92 "Display", "Arial Narrow", sans-serif; letter-spacing: -.01em; text-wrap: balance }
.price { font-variant-numeric: tabular-nums }
```

**Risk:** low. Wider faces can wrap buttons and menus: check 320px.
**Not when:** there is a brand face. Use it, and get the contrast from size.

## 6. Colour taken from the subject

**Symptom:** indigo to purple, grey text, a different tint per card.
**Why generic:** the framework's default ramp.
**Do:** sample two or three colours from the materials in the pictures: paper, enamel, brass, rubber. One ground, one ink, one accent, used with restraint.

```css
:root { --ground: #edeae2; --ink: #17201d; --accent: #1f4b45; --on-accent: #fff; --signal: #a8421c }
```

**Risk:** low. Recheck contrast for every pair, including hover, focus and error.
**Not when:** brand colours are fixed. Change their proportions instead.

## 7. Lists instead of three equal cards

**Symptom:** identical rounded cards with shadow and hover lift.
**Why generic:** it gives everything the same weight and hides that some things matter more.
**Do:** plain rows with rules, or one large statement with a picture, or two unequal columns.

```html
<!-- before -->
<div class="cards"><article class="card">…</article> ×3</div>
<!-- after -->
<dl class="promises"><div><dt>We quote before we start</dt><dd>No surprise bills.</dd></div>…</dl>
```

**Risk:** medium. Keep the headings and their levels; scripts may select `.card`.
**Not when:** the items really are comparable things to choose between, with pictures.

## 8. Prices as a price list

**Symptom:** seven prices in seven boxes.
**Why generic:** people cannot compare numbers that are not in a column.
**Do:** a list or a table, name left, price right, one short line under each. Where each item had its own heading, keep it: a list with `h3` inside loses nothing for search or screen readers.

```html
<ul class="rates">
  <li><h3>Full service</h3><p>Strip, clean, re-grease.</p><strong>£85</strong></li>
</ul>
```

**Risk:** medium: every price and condition must come across. The inventory lists them.
**Not when:** there are three plans with long feature lists. Then compare them in columns.

## 9. Rhythm

**Symptom:** every section centred, same padding, alternating white and pale grey.
**Why generic:** the eye gets no sense of where it is or what matters.
**Do:** change one thing at each boundary: full bleed, then a narrow column; light, then one dark band; dense list, then one quiet picture. Left align by default.

```css
section { padding-block: 6rem }                       /* before: all of them */
.bleed { padding: 0 }  .dark { background: var(--ink); color: var(--ground) }
.split { display: grid; grid-template-columns: 5fr 7fr; gap: 6vw }
```

**Risk:** medium. Reordering sections changes reading and tab order; move markup, do not use CSS `order`.
**Not when:** the page is a reference page people scan. Keep it even.

## 10. Steps that look like the job

**Symptom:** 01, 02, 03 in three cards.
**Why generic:** numbering used as decoration.
**Do:** keep numbers only for a real sequence. Lay them along one line, or attach them to a picture of the thing being worked on. Use an ordered list so the order is in the markup.

```html
<ol class="steps"><li><h3>Drop off</h3><p>We tag your bike.</p></li>…</ol>
```

**Risk:** low.
**Not when:** there is no order. Use prose.

## 11. One tactile piece

**Symptom:** nothing on the page answers the hand.
**Why generic:** it could be a printed leaflet.
**Do:** one object from the idea, that does one thing with weight: spin, press, pour, stamp. Pre-rendered frames with light baked in look better and cost less than live 3D. Look for symmetry: a wheel whose spokes repeat every eighth of a turn needs frames for one eighth only, and their average is its motion blur. Start from `design-pieces` if one fits the subject.

```js
velocity *= Math.exp(-dt * friction);
angle = (angle + velocity * dt) % period;
draw(frames[Math.floor(angle / period * frames.length)]);
if (Math.abs(velocity) > rest) requestAnimationFrame(tick);
```

**Risk:** medium: weight, scroll capture on touch, motion sickness. Load frames after the page, keep vertical scrolling, give a real button, do nothing on its own with reduced motion.
**Not when:** it does not come from the subject, or the page is a tool used all day.

## 12. A scroll film

**Symptom:** the product or place has a story that one picture cannot tell.
**Why generic:** a row of fading boxes stands in for the story.
**Do:** use `design-cinema`. One sentence, one move of the camera, native scrolling.

```html
<section class="film" style="height: 400vh"><canvas></canvas><noscript><img src="still.webp" alt="…"></noscript></section>
```

**Risk:** high: megabytes, phones, the most work.
**Not when:** visitors come to book or buy quickly. Use move 11 or a still.

## 13. A form worth filling in

**Symptom:** unstyled stack or two cramped columns, faint borders, a tiny button.
**Why generic:** it looks like nobody expects it to be used.
**Do:** large fields, labels above, groups with a plain heading, a wide button that says what happens, errors beside the field, and the phone number next to it. A shape from the trade, such as a job ticket, can hold it.

```html
<!-- restyle around the same fields; name, id, action, method and required stay -->
<fieldset><legend>You</legend><label>Phone<input name="phone" type="tel" required></label></fieldset>
```

**Risk:** high: this is where money is lost. Send it in a test and compare the request.
**Not when:** the form is embedded from another service. Style around it.

## 14. Motion with one reason

**Symptom:** everything fades up; every card lifts.
**Why generic:** motion as a coating.
**Do:** remove it all, then add one moment that shows something: a light change, a crop that opens, a picture that stays while its list moves. Content is visible without it.

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) { .reveal img { animation: open linear both; animation-timeline: view(); animation-range: entry cover 45% } }
}
@keyframes open { from { clip-path: inset(12% 8%) } }
```

**Risk:** medium. Hidden-until-animated content fails without scripts and in screenshots.
**Not when:** people return daily to do work.

## 15. Header and footer

**Symptom:** emoji logo, underlined purple links, a grey footer of one centred stack.
**Why generic:** the parts nobody designed.
**Do:** a wordmark set in the display face, quiet links, one action. Make the footer answer "where, when, how to reach" in large type.

```css
.foot-phone { font: 700 clamp(2.4rem, 7vw, 6rem)/1 "Display", sans-serif }
```

**Risk:** medium: the mobile menu is script-driven. Keep its ids and `aria-expanded`.
**Not when:** the header is shared with an application you are not changing.

## 16. Details

**Symptom:** default focus rings or none, inconsistent radii, widows, a jumpy sticky header.
**Why generic:** care shows at the edges.
**Do:** one radius rule, a visible focus style in the accent, `text-wrap: balance` on headings and `pretty` on text, `scroll-margin-top` for anchors, 44px touch targets, real hover and pressed states.

```css
:focus-visible { outline: 3px solid var(--signal); outline-offset: 3px }
:target { scroll-margin-top: 5rem }
```

**Risk:** low.
**Not when:** never skip it, but do it last.
