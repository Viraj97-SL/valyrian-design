# 7. Accessibility: designing for how people really are

## In short

- Target **WCAG 2.2 level AA**. It is the standard most laws and contracts refer to, directly or through a related one. It is a floor.
- Use the right HTML element first. `button`, `a`, `label`, `table`, `dialog` and headings bring keyboard support and names with them.
- Everything works with a keyboard, in a sensible order, with focus you can see.
- Text contrast 4.5:1, large text 3:1, control edges and meaningful graphics 3:1. Never colour alone.
- Targets 24 by 24 px at least, or spaced apart; aim for 44 by 44 px on touch.
- Page works at 320 px wide and with text at 200%.
- Motion is opt-in under `prefers-reduced-motion: no-preference`. Anything that moves by itself for over 5 seconds beside other content has a pause button.
- Automated checks find only part of the problems. Always add a keyboard pass, a zoom pass and a screen reader pass.
- Accessibility is a design decision made on day one. Added at the end it is expensive and ugly.

## The problem

A gallery publishes a beautiful events page. Its booking control looks like this:

```text
<div class="btn" onclick="book()"><img src="ticket.svg"></div>
```

With a mouse, it is perfect. Press Tab and it is skipped, so someone who cannot use a mouse cannot book. A screen reader finds an image with no text, and may read the file name or say nothing. A person using voice control says "click Book" and nothing is called Book. In Windows high contrast mode the background disappears, and so may the button.

One wrong element shut out four groups of people. The repair is shorter than the fault:

```text
<button type="button">Book tickets</button>
```

That is the main lesson of this chapter. Most accessibility is not extra work placed on top. It is choosing the thing that already works.

## 1. Who this is for

The World Health Organization estimates that about 1.3 billion people, roughly one in six, live with a significant disability. But "disabled users" as a separate crowd is a misleading picture. Ability changes with age, injury, place and equipment.

| | Lasting | For now | In this situation |
|---|---|---|---|
| **See** | Blind, low vision, colour blind | Eye surgery | Sun on the screen |
| **Hear** | Deaf | Ear infection | Noisy train, sleeping baby |
| **Move** | One arm, tremor | Broken wrist | Carrying a child |
| **Think and read** | Dyslexia, memory loss | Medication, grief | Tired, stressed, second language |

The last row is the largest and the least discussed. Plain words, calm pages and forgiving forms are accessibility work.

Some tools people use, so you can picture them:

- A **screen reader** turns the page into speech or braille. People jump by headings, links and form fields, as a sighted reader scans.
- **Magnification** shows a small part of the page, very large. Messages that appear far from the current point go unseen.
- **Voice control** acts on visible names: "click Search".
- A **switch** moves through controls with one or two buttons. Each extra stop costs seconds.

## 2. WCAG from zero

The **Web Content Accessibility Guidelines (WCAG)** are published by the W3C, the body that also publishes web standards. Version 2.2 is current. The requirements are called **success criteria**, each written so that it can be tested. They have three levels:

- **A:** without it, some people are locked out completely.
- **AA:** the usual target. To claim AA you must meet all of A and all of AA.
- **AAA:** stricter. Not expected across whole sites, but individual ones make fine defaults.

They follow four principles. The page must be **perceivable** (I can sense it), **operable** (I can work it), **understandable** (I can make sense of it) and **robust** (my software can read it).

WCAG 3 is an unfinished draft, years from replacing 2.2, and its contrast method is undecided. Do not design to it, and do not believe a tool that says it checks for it.

These criteria catch most design faults:

| Criterion | Level | In plain words |
|---|---|---|
| 1.1.1 Non-text content | A | Images that mean something have a text alternative |
| 1.3.1 Info and relationships | A | Structure you can see is also in the code |
| 1.4.1 Use of colour | A | Colour is never the only signal |
| 1.4.3 Contrast (minimum) | AA | Text 4.5:1; large text 3:1 |
| 1.4.4 Resize text | AA | Works at 200% |
| 1.4.10 Reflow | AA | Works at 320 px wide with no sideways scrolling |
| 1.4.11 Non-text contrast | AA | Control edges and meaningful graphics 3:1 |
| 1.4.13 Content on hover or focus | AA | Tooltips can be dismissed, pointed at, and stay |
| 2.1.1 / 2.1.2 Keyboard | A | All of it works by keyboard, with no traps |
| 2.2.2 Pause, stop, hide | A | Automatic movement can be stopped |
| 2.4.3 / 2.4.7 Focus | A / AA | Order makes sense; focus is visible |
| 2.4.11 Focus not obscured | AA | A sticky bar never fully hides the focused item |
| 2.5.3 Label in name | A | The spoken name contains the visible words |
| 2.5.7 Dragging | AA | Anything dragged can also be done by taps |
| 2.5.8 Target size | AA | 24 px, or enough space |
| 3.3.1 to 3.3.3 Errors | A / AA | Errors are named, in text, with a fix |
| 3.3.8 Authentication | AA | No memory or puzzle test without another way; pasting works |
| 4.1.2 Name, role, value | A | Software can tell what each control is and its state |
| 4.1.3 Status messages | AA | Updates are announced without moving focus |

## 3. Structure: the page you cannot see

Browsers build a second version of your page, the **accessibility tree**. Each control in it has a **name** (Book tickets), a **role** (button) and perhaps a **state** (expanded). Assistive software reads this tree, not your pixels.

The bones look like this:

```html
<a class="skip" href="#main">Skip to content</a>
<header>
  <nav aria-label="Main">
    <a href="/">Harrow Street Gallery</a>
    <a href="/events" aria-current="page">Events</a>
  </nav>
</header>
<main id="main" tabindex="-1">
  <h1>Events in May</h1>
  <section aria-labelledby="talks">
    <h2 id="talks">Evening talks</h2>
    <h3>Repairing a painted ceiling</h3>
    <p>Thursday 14 May, 7 pm. Step-free entrance on Cole Lane.</p>
    <button type="button">Book tickets <span class="visually-hidden">for Repairing a painted ceiling</span></button>
  </section>
</main>
```

```css
.visually-hidden {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
  overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
}
.skip { position: absolute; inset: 0.5rem auto auto 0.5rem; z-index: 10; padding: 0.75rem 1rem; background: #ffffff; color: #1d2939; }
.skip:not(:focus) { clip-path: inset(50%); }
```

Rules that carry most of the weight:

- **One `h1`, then levels in order.** Choose the level for structure and the size in CSS. *Test:* read only the headings. Do they tell the story?
- **Name every landmark that appears twice,** such as two `nav` elements.
- **Links go places; buttons do things.** A link can be opened in a new tab. A button cannot.
- **Names are specific.** Six identical "Book tickets" buttons are useless in a list of buttons. The hidden words fix it, and the visible words stay at the start, so voice control still works.
- **DOM order is reading order.** CSS `order`, `row-reverse` and grid placement move pixels only. If the visual order differs, keyboard and speech will seem to jump.

### Text alternatives

Ask: *if the picture failed to load, what sentence would do its job here?*

| Image | `alt` |
|---|---|
| Photo of the restored ceiling | "The ceiling after repair: gold stars on deep blue, one corner left bare" |
| Magnifying-glass icon in a search button | "" on the image; the button is named "Search" |
| Chart | The finding: "Visits doubled after free Sundays began". Data in a table nearby |
| Decorative swirl | "" (empty, not missing) |

Do not begin with "Image of". Screen readers already say that.

### ARIA, carefully

**ARIA** is a set of attributes that change the accessibility tree. It changes what is *announced*. It adds no behaviour. `role="button"` on a `div` announces a button and gives you no focus, no Enter key and no Space key. So the first rule is: do not use ARIA if an HTML element already does the job. Use it for what HTML lacks: `aria-expanded`, `aria-current`, `aria-live`, and links between elements such as `aria-describedby`.

Wrong ARIA is worse than none, because it makes a promise the page breaks.

## 4. Keyboard

People expect: Tab moves forward between controls, Shift+Tab goes back, Enter follows links and presses buttons, Space presses buttons and ticks boxes, arrows move *inside* a group such as radios or tabs, Escape closes the thing on top.

Three duties follow.

**Reach everything.** Native controls do it for you. For custom ones, `tabindex="0"` joins the natural order, and `tabindex="-1"` allows focus from a script only. Never use a positive number: it jumps ahead of the whole page.

**Trap nobody.** If Tab can enter, Tab or Escape can leave.

**Move focus when the page changes under it.** After opening a dialog, focus goes inside. After closing, back to the opener. After deleting a row, to the next row or the list heading. After a route change in a single-page app, to the new `h1` (give it `tabindex="-1"`).

### Worked example: tabs

Tabs are a good exercise because HTML has no element for them. This version starts as ordinary sections with links. The script then upgrades it. Focus uses a **roving tabindex**: one Tab stop for the whole group, arrows inside it.

```html
<div class="tabs">
  <ul>
    <li><a href="#getting-here">Getting here</a></li>
    <li><a href="#access">Access</a></li>
    <li><a href="#families">Families</a></li>
  </ul>
  <section id="getting-here"><h2>Getting here</h2><p>Four minutes on foot from the tram stop.</p></section>
  <section id="access"><h2>Access</h2><p>Step-free entrance on Cole Lane. Two wheelchairs to borrow.</p></section>
  <section id="families"><h2>Families</h2><p>Drawing boards at the desk, free, all day.</p></section>
</div>
```

```js
for (const root of document.querySelectorAll('.tabs')) {
  const list = root.querySelector('ul');
  const tabs = [...list.querySelectorAll('a')];
  const panelOf = (tab) => root.querySelector(tab.hash);

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Visitor information');
  for (const tab of tabs) {
    tab.parentElement.setAttribute('role', 'presentation');
    tab.setAttribute('role', 'tab');
    tab.id = `tab-${tab.hash.slice(1)}`;
    tab.setAttribute('aria-controls', tab.hash.slice(1));
    const panel = panelOf(tab);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0; // The panel holds only text, so make it reachable.
  }

  function select(chosen, moveFocus = true) {
    for (const tab of tabs) {
      const on = tab === chosen;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panelOf(tab).hidden = !on;
    }
    if (moveFocus) chosen.focus();
  }

  list.addEventListener('click', (event) => {
    const tab = event.target.closest('a');
    if (!tab) return;
    event.preventDefault();
    select(tab);
  });
  list.addEventListener('keydown', (event) => {
    const at = tabs.indexOf(event.target);
    const last = tabs.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last, ' ': at }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    select(tabs[to]);
  });
  select(tabs.find((tab) => tab.hash === location.hash) ?? tabs[0], false);
}
```

This follows the W3C's ARIA Authoring Practices pattern for tabs. Notice the cost: about fifty lines for something three headings would also do. Often the most accessible tab set is no tab set.

## 5. Focus you can see

Never write `outline: none` without a replacement. Use `:focus-visible`, which shows the ring for keyboard use and, usually, not for a mouse click.

```css
:focus-visible { outline: 3px solid #1d2939; outline-offset: 3px; box-shadow: 0 0 0 3px #ffffff; }
html { scroll-padding-top: 5rem; } /* The height of a sticky header, plus room. */
```

The outline is dark and the band inside it is white, so one of the two shows on nearly any background. The scroll padding stops the browser from scrolling a focused item under a sticky header, which is one way to fail 2.4.11. A sticky bar at the *bottom* needs `scroll-padding-bottom`.

WCAG AA asks that focus is visible, and that contrast of what identifies a control or state is 3:1. A stricter measure of size (2.4.13) is AAA. The ring above is a sound default.

A focus ring is also a design opportunity. Choose its colour and offset with the same care as the button.

## 6. Colour and contrast

**Contrast ratio** compares the light given off by two colours, from 1:1 (same) to 21:1 (black on white).

```
#999999 on white    2.85:1   fails
#777777 on white    4.48:1   fails, by a hair. There is no rounding up.
#767676 on white    4.54:1   passes AA for text
#595959 on white    7.0:1    passes AAA for text
white on #f28c28    2.45:1   fails, even for large text
#1f1300 on #f28c28  7.43:1   passes: change the text, keep the orange
```

The last two lines rescue many brands. When white on a bright brand colour fails, try a very dark tint of the same hue as text.

"Large" means about 24 px, or about 18.5 px bold. Test text over photographs at its *worst* point, or give it a solid backing. Test hover, focus, visited, error and placeholder colours, and both themes.

**Never colour alone.** Roughly one man in twelve and one woman in two hundred, in populations of northern European descent, has some form of colour vision deficiency. In code, "red means late" becomes a word plus a colour:

```html
<ul class="departures">
  <li><strong>07:20</strong> Skarra <span class="late">Late, now 07:45</span></li>
  <li><strong>08:05</strong> Little Holm <span>On time</span></li>
</ul>
```

```css
.late { color: #b3261e; font-weight: 700; }
main p a, footer p a { text-decoration: underline; } /* Links in text need more than a colour. */
@media (forced-colors: active) {
  .card, .button { border: 1px solid; } /* Backgrounds and shadows vanish here; borders stay. */
}
```

*Quick test:* set the screen to greyscale. Can you still use the page?

## 7. Motion

Large movement, parallax and zooming can cause nausea, dizziness or migraine in people with vestibular conditions. People can tell their system to reduce motion, and the browser passes this on.

Write the still page first, and add movement for those who have not objected:

```css
.notice { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .notice { animation: arrive 240ms ease-out; }
  @keyframes arrive { from { opacity: 0; transform: translateY(0.75rem); } }
}
```

Written this way round, a mistake leaves a still page and not a dizzy visitor. Reduced does not have to mean none: a short fade is usually fine where a slide was. Movement tied to an interaction is covered by an AAA criterion (2.3.3). This project treats it as a requirement.

Two rules are firm. Anything that starts by itself, lasts over five seconds and sits beside other content needs a visible pause, stop or hide control (2.2.2, A). Nothing flashes more than three times in one second (2.3.1, A), because it can trigger seizures.

## 8. Size, space and zoom

A 24 by 24 px target meets AA (2.5.8). Smaller is allowed if a 24 px circle centred on it touches no other target or circle, and links inside a sentence are exempt. The 44 px figure comes from the AAA criterion and from platform guidance, and is the better aim on touch screens. Enlarge the target without enlarging the picture:

```html
<button class="icon-button" type="button" aria-label="Close">
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2"/></svg>
</button>
```

```css
.icon-button { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; background: none; color: inherit; }
```

**Zoom.** At 400% on a 1280 px screen, your page has 320 px. That is why the phone layout is also the low-vision layout. Never write `user-scalable=no` or `maximum-scale=1`. Use `rem` for type. Use `min-height`, not `height`, on anything holding text, so that it can grow.

**Text spacing.** Some readers apply their own spacing (1.4.12). You do not need to use those values. Your boxes need to survive them.

## 9. Announcing change

A sighted person sees "3 results" change to "12 results". A screen reader user hears nothing unless you say so. A **live region** is an element whose changes are read out.

```html
<p id="result-count" role="status"></p>
```

```js
function announce(count) {
  document.querySelector('#result-count').textContent = count === 1 ? '1 event found' : `${count} events found`;
}
```

Have the empty element in the page from the start. One inserted together with its text is often missed. Announce results, not every keystroke. `role="status"` waits politely; `role="alert"` interrupts and is for real problems. If you move focus to a message, do not also announce it.

## 10. The testing routine

Automated tools find missing names, poor contrast and broken references. They cannot know whether an `alt` is true, whether focus order makes sense, or whether an error helps. Estimates of the share they catch vary with method, from about a third to over half. Whichever is right, a clean report is the start of testing.

Per component, five minutes:

1. **Tool.** Run axe or Lighthouse. Fix everything it reports.
2. **Keyboard.** Put the mouse away. Tab from top to bottom. Can you see where you are? Reach all of it? Leave all of it? Finish the task?
3. **Zoom.** Browser at 200%, then 400%. Then 320 px wide. Nothing cut off, nothing covered, no sideways scrolling.
4. **Settings.** Reduced motion, dark theme, forced colours, greyscale.

Per page or release, twenty minutes:

5. **Screen reader.** NVDA (free) with Firefox or Chrome on Windows; VoiceOver with Safari on a Mac (Command+F5); VoiceOver or TalkBack on a phone. Move by headings, then by controls, then finish the main task *without looking*.
6. **Read the tree.** Browser developer tools show the accessibility tree. Check name, role and state of anything custom.

For anything that matters, pay disabled people to try it. They will find problems no routine finds, and simpler ways round them.

Write results as you found them: "Tested with NVDA and Firefox, keyboard, 400% zoom. Not tested with voice control." Never write "fully accessible".

## 11. The law, briefly

This is orientation, not legal advice. It was checked in December 2026 and it changes.

- **European Union.** The European Accessibility Act has applied since 28 June 2025 to a list of products and services, including e-commerce, banking and e-books, sold to consumers in the EU. Very small service businesses (under 10 staff *and* up to €2 million turnover or balance sheet) are reported to be exempt. Being outside the EU does not by itself put you outside the Act. The related technical standard, EN 301 549, covers more than web pages; a 2026 version is reported to move from WCAG 2.1 to 2.2. Check its official status.
- **United Kingdom.** The Equality Act 2010 requires reasonable adjustments by service providers. Public sector bodies have specific website rules based on WCAG AA, and must publish an accessibility statement.
- **United States.** The Americans with Disabilities Act is widely applied to websites through court cases. For state and local government there is a specific rule using WCAG 2.1 AA. In April 2026 its dates were moved by a year: to 26 April 2027 for governments serving 50,000 people or more, and 26 April 2028 for smaller ones and special districts.
- **Elsewhere.** Many countries have their own rules. Look yours up.

Two warnings. Meeting WCAG is strong evidence, but no tool can certify you as "compliant". And **accessibility overlays**, scripts that promise to fix a site with one line, do not repair the underlying code; many disabled people report that they get in the way.

## Common mistakes

- **Hover-only information.** *Sign:* on a phone, the answer cannot be reached.
- **Placeholder as label.** *Sign:* start typing, and you cannot tell what the field was.
- **Custom select boxes.** *Sign:* typing a letter does nothing. Style the native one.
- **Pale grey "elegant" text.** *Sign:* you lean towards the screen. Measure it.
- **`aria-label` on a `div` or `span` with no role.** Often ignored. Use real text.
- **Icons hidden from nobody.** *Sign:* a reader says "image" before each menu item. Add `aria-hidden="true"` to decoration.
- **"We will do it in phase two."** *Sign:* there is no phase two.

## Exercises

**1.** A card has a photo, title, text and "Read more". The whole card must be clickable. How?

*Answer:* Put one real link on the title. Stretch it over the card with `a::after { content: ""; position: absolute; inset: 0; }` and `position: relative` on the card. Remove "Read more", or make it plain text hidden from assistive technology. There is one Tab stop with a useful name. Do not wrap the whole card in a link: all its text becomes the name.

**2.** Name three faults in `<a href="#" onclick="openMenu()"><i class="icon-menu"></i></a>`.

*Answer:* It performs an action, so it should be a `button`. It has no name. It does not say whether the menu is open. Also, `href="#"` jumps to the top of the page. Repair: `<button type="button" aria-expanded="false" aria-controls="nav">Menu</button>`.

**3.** Placeholder text is `#6b7280` on a `#e7ebf0` field. The ratio is 4.04:1. Does it pass?

*Answer:* No. Placeholder text is text and needs 4.5:1. `#4b5563` gives 6.31:1. Better still, move the words into a visible hint.

**4.** A product gallery is changed only by swiping. Which criterion does it risk, and what is the repair?

*Answer:* A path-based swipe risks 2.5.1 Pointer Gestures (A), dragging a slider risks 2.5.7 (AA), and both risk 2.1.1 Keyboard (A). Add Previous and Next buttons, and keep the swipe.

## Checklist

- [ ] `lang` set, useful `<title>`, one `h1`, headings in order, landmarks present.
- [ ] Real buttons, links and labels. ARIA only where HTML has no answer.
- [ ] Every control has a specific name containing its visible words.
- [ ] Whole task done by keyboard, focus always visible and never covered.
- [ ] Contrast measured for every state and theme. Works in greyscale.
- [ ] Targets at least 24 px, main touch controls 44 px.
- [ ] 200% text, 400% zoom and 320 px width all work.
- [ ] Reduced motion respected; automatic movement can be paused.
- [ ] Dynamic changes are announced or receive focus.
- [ ] Video has captions; audio has a transcript.
- [ ] Tool, keyboard, zoom and screen reader passes done, and the report says what was not tested.

## Sources

"Opened" means the text was read for this chapter. "Summary" means only an extract was read. The code is original and was run in Chromium with axe.

- [WCAG 2.2 success criteria, source files](https://github.com/w3c/wcag/tree/main/guidelines/sc) and the [published standard](https://www.w3.org/TR/WCAG22/). Most criteria named here were opened, for this chapter or for the project's research notes.
- [ARIA Authoring Practices, tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/). Opened in its source repository.
- [Vercel, Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines). Opened.
- [Apple, Human Interface Guidelines: accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility). Opened for the project's research notes.
- [WHO, Disability fact sheet](https://www.who.int/news-room/fact-sheets/detail/disability-and-health). Not opened; figure from general knowledge.
- [European Accessibility Act, Directive 2019/882](https://eur-lex.europa.eu/eli/dir/2019/882/oj), [CCPC guidance on very small businesses](https://www.ccpc.ie/business/enforcement/accessibility/european-accessibility-act-guidelines-for-microenterprises/), [Deque on EN 301 549 v4.1.1](https://www.deque.com/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/). Summary.
- [US Federal Register, extension of compliance dates, 20 April 2026](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web). Summary.
- [UK guidance on public sector accessibility rules](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps). Not opened.
