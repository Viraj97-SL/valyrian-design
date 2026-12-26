# Components

Working pages in `assets/`: `navigation.html`, `cards-and-bento.html`, `pricing.html`, `forms.html`, `feedback-states.html`, `data-table.html`, `testimonials-and-proof.html`, `footers.html`. Charts and live dashboards have their own chapter, `charts-and-dashboards.md`.

## In short

- Start from the task, not the component. "People compare three walks" leads to a design. "We need cards" does not.
- Site menus are lists of links opened by a button. They are not `role="menu"`.
- Use `<dialog>` with `showModal()` for anything that covers the page. It handles focus, Escape and the page behind.
- Cards have four jobs: compare, browse, scan, select. Pick one before you draw.
- A bento cell is as big as its content needs. If you cannot say why a cell is that size, use a plain grid.
- Pricing asks how much people use, works out the cost, and names the plan they should buy.
- Check a form when a step is submitted. List the errors at the top, link each one to its field, and repeat it beside the field.
- Undo beats "Are you sure?" when the action can be reversed. Confirm only what cannot be.
- Loading, slow, empty, broken and offline are five messages, not one.
- Proof is real or it is absent. Never invent a quote, a client or a number.
- Pressable things are about 44 px, and nothing depends on hover.

## The problem this chapter solves

Ask for "a pricing section" and you get three cards, the middle one raised, each with a list of ticks. Now take a swimming pool. A visitor wants to know one thing: *which pass is cheapest for me?* Three cards cannot say, because the answer depends on how often they swim. The visitor does the sum alone, or leaves. The section was copied from other pages, and nobody asked what the reader is trying to do.

A **component** is a piece of interface you can use again: a menu, a form, a table. It has three layers:

```
task        what the person is trying to find out or do
behaviour   what happens on click, key, error, slow network
look        type, colour, shape, motion
```

The middle layer is nearly the same on every site, and the working pages finish it. Spend your time on the other two, which should differ on every site.

Two terms used below:

- **Focus** is the place on the page that receives key presses. A visible ring marks it. If focus is lost, a keyboard user is lost.
- A **live region** is an element that screen readers read aloud when its text changes. `role="status"` waits for a pause. `role="alert"` interrupts.

---

## Navigation

### The task

People arrive with a goal in their own words: "stop my shed door dropping". The shop thinks in departments. The demo therefore sorts its menu by verb: hinge it, hang it, fix it, lock it, pull it.

### When to use each part

| Part | Use when | Skip when |
|---|---|---|
| Plain links in the header | Up to about six sections | |
| Large menu panel | Many sections, and seeing them together helps people choose | You are filling it with pictures because it is big |
| Phone menu | The links do not fit | Three links would fit on one line |
| Command palette | People return often, or items have many names | It is the only way to find something |
| Breadcrumbs | The site is three or more levels deep | The site is flat |
| Tabs | Short, parallel views of one thing, one needed at a time | People compare the views, or read them in order |

### How it works

**The panel is a disclosure.** That is a button that shows and hides something, and reports which with `aria-expanded`.

```html
<button aria-expanded="false" aria-controls="panel">What do you need to do?</button>
<div id="panel" hidden> …headings and ordinary links… </div>
```

In accessibility terms, `role="menu"` means what a desktop program has: arrow keys only, and Tab leaves at once. The [ARIA Authoring Practices example](https://github.com/w3c/aria-practices/blob/main/content/patterns/disclosure/examples/disclosure-navigation.html) avoids that role for site navigation for this reason.

The panel closes in four ways: the button, Escape, a press outside, and Tab moving out of the header. Escape puts focus back on the button. It opens on click, never on hover, which touch screens do not have.

**One list feeds every menu.** The links stand once in the HTML, at the foot of the page. The script builds the panel, the phone menu and the palette from them. Without scripts, the header links jump to that list.

**The palette is a combobox.** Focus stays in the text field. `aria-activedescendant` holds the id of the highlighted option, so the screen reader can read it while the person keeps typing. What makes it useful is a list of other names: "plastic thing in the wall" finds wall plugs.

**Tabs use one Tab stop.** Tab moves to the selected tab, arrow keys move between tabs, and Tab again moves into the content. The selected tab has `tabindex="0"` and the others `-1`. If each tab loads from a server, wait for Enter before switching.

### What to change

The verbs, the drawings, the type. Then the `ALSO` list: fill it from your real search logs.

### Failure modes

- **The page jumps when the panel opens.** The panel is in the flow. Position it absolutely under the header.
- **Tab goes behind an open phone menu.** You built it from a `div`. Use `<dialog>`.
- **"Home / Products / Item" wraps on phones.** Show only the parent, as one step back.

### Acceptance criteria

- [ ] Open, move, choose and close every menu with the keyboard alone. After closing, focus is where it was.
- [ ] `aria-expanded` changes with the panel. `aria-current="page"` marks the present page.
- [ ] At 320 px and at 200% zoom, every link can be reached.
- [ ] Without scripts, every section can still be reached.

---

## Cards and bento

### The task

A **card** groups facts about one thing. The box is optional. The four jobs need different designs:

| Job | Example | What matters | Layout |
|---|---|---|---|
| Compare | Three guided walks | The same fact at the same height | Equal columns, shared rows |
| Browse | Animals of the pool | The picture | No box, images at true relative size |
| Scan | A log of sightings | One glance each | Compact rows |
| Select | Kit to hire | Being sure what is chosen | A real checkbox, whole card pressable |

### How it works

**Subgrid lines up the facts.** Without it, a two-line title pushes everything below it down on one card only, and the eye can no longer move sideways.

```css
.walks { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); }
.walk  { display: grid; grid-row: span 5; grid-template-rows: subgrid; row-gap: 0; }
```

Each card spans five rows and lends those rows to its children, so all the dates, times and titles share lines. `min(100%, 17rem)` stops the columns overflowing on a narrow phone.

**The whole card is pressable, but the link is only the title.** An `::after` on the link covers the card. A screen reader then hears "Under the ledge, link" and not a paragraph.

```css
.walk { position: relative; }
.walk h3 a::after { content: ""; position: absolute; inset: 0; }
```

**Container queries let one card serve two places.** `@media` asks how wide the window is. `@container` asks how wide the card's own box is. In the demo the same HTML is a row in the main list and a small card in the side column.

```css
.lane { container: lane / inline-size; }
@container lane (min-width: 36rem) { .sight { grid-template-columns: 4.5rem 1.2fr 1fr max-content; } }
```

**Select cards are labels around real inputs.** Keyboard, touch and screen reader then work already. Show the choice in more than colour: the demo adds a tick and fills the card.

### Bento: size needs a reason

A **bento** is a grid with cells of different sizes. It is on [lists of tired trends](https://www.creativeboom.com/insight/10-trends-creatives-are-so-over-in-2026/), because sizes are often chosen only to look varied. Size tells people what matters, so give each cell a reason. In the demo, a button prints them:

| Cell | Size | Reason |
|---|---|---|
| Tide curve | Widest | Time needs width |
| Steps closed | Second, and second in order | Safety |
| Anemone | Tall | The animal is taller than it is wide |
| Water temperature | Smallest | One number |

Before: *six equal features, one stretched for rhythm.* After: *the tide time is largest, because a wrong tide is dangerous.*

### Failure modes

- **Every card has an icon, a title and a sentence.** Nobody chose a job. Go back to the table.
- **The order changes on phones.** Keep the HTML in order of importance, and let the grid place cells on wide screens.
- **Chosen cards look like hovered cards.** Add a tick.

### Acceptance criteria

- [ ] You can name the job of each card type.
- [ ] Every bento cell has a one-sentence reason for its size.
- [ ] A long title in one card does not break alignment.
- [ ] Reading order on a phone is order of importance.
- [ ] Cards work with one item, with none, and with a missing picture.

---

## Pricing

### The task

People do not buy features. They ask: *which one, for me, and what is the catch?*

### The theory: break-even

Two prices, one per use and one flat, cross at a single point. Below it the per-use price is cheaper. Above it the flat price is.

```
break-even = flat price ÷ price per use
£38 ÷ £5.20 = 7.3   so from 8 swims a month, the flat pass is cheaper
```

Show this number, even when it sends people to the cheaper plan. And ask gently, because people guess high. A [well-known study of gym contracts](https://www.aeaweb.org/articles?id=10.1257/aer.96.3.694) reported that many members on flat contracts would have paid less per visit. We have not read it in full, so take the idea and not a figure.

### How it works

- The slider sets the number of swims. Every cost is worked out from one list, `PASSES`. The verdict, the button and the highlighted column are worked out from the same list, so they cannot disagree.
- The four lanes share one scale, from £0 to twenty single swims. A shorter swim is always a cheaper month.
- The strip under the slider shows where the advice changes.
- The table holds **only rows that differ**. Things every plan has are listed once, below.
- The last row says when each plan is the **wrong** choice.

### What to change

The list of plans, then the picture. For parcels, use a weight; for software seats, desks. Keep one shared scale.

### Failure modes

- **"Most popular" on the plan you want to sell.** Say "cheapest for you", and work it out.
- **The yearly price is shown per month in large type.** Print what leaves the bank today.
- **Cancelling is not mentioned.** Give it a row.
- **There is nothing to calculate.** Plans differ in kind, not in use. Then drop the slider, keep the table, and write one sentence on who each plan is for.

### Acceptance criteria

- [ ] At every slider position the named plan really is the cheapest. Test the values on both sides of each break-even.
- [ ] Today's payment, the renewal and how to cancel are on the page.
- [ ] Without scripts, prices and the table are still there.

---

## Forms

### The task

Each field costs effort, so first delete fields. For each one ask: what will we do with the answer?

### Steps or one page?

Use steps when there are groups that depend on each other, or more than about eight questions. Use one page when there are few, or when people check answers against each other. Steps need progress, a way back, and a review before anything final.

### How it works

**Validation happens on submit.** Checking while someone types calls an unfinished email address wrong. In the demo a step is checked when the person continues. Only a field already marked wrong is checked again as they leave it, so the error disappears once it is fixed.

**Errors are shown twice.** A summary at the top gets focus, says how many things to fix, and links to each field. The same words stand beside the field. This is the [GOV.UK error summary](https://github.com/alphagov/govuk-design-system/blob/main/src/components/error-summary/index.md) pattern, which also asks for the focus move and the links.

**An error message says what to do.**

| Instead of | Write |
|---|---|
| Invalid input | The email address needs an @ sign. |
| Required | Choose the night you leave. |
| Date out of range | Bookings go up to Friday 26 March. Choose an earlier night. |

**The connections are in the HTML.** `aria-invalid` marks the field, and `aria-describedby` points to the hint *and* the error, so both are read out.

```html
<label for="email">Email</label>
<p id="email-h">For your ticket, and to tell you if the train is late.</p>
<p id="email-e">The email address needs an @ sign.</p>
<input id="email" type="email" autocomplete="email" aria-invalid="true" aria-describedby="email-h email-e">
```

**Each step has an address.** The script adds a history entry for each step, so the browser's Back button goes back one step and not out of the form.

**Progress is saved on the device**, half a second after the last change, and the page says so and offers to clear it. Never store card numbers, passwords or health details this way.

**Sending has three states.** The button stays, changes its label and ignores a second press. It uses `aria-disabled`, not `disabled`, because a disabled button loses focus. If sending fails, the answers stay.

### What to change

`RULES`, which holds one small function per field. Draw your own progress picture in place of the train windows, and keep step names short.

### Failure modes

- **Hints as placeholders.** They vanish on typing. Use a hint line.
- **Phone keyboards show the wrong keys.** Set `type`, `inputmode` and `autocomplete`.
- **A date is one day wrong at night.** `toISOString()` gives the date in UTC. Build it from the local year, month and day.

### Acceptance criteria

- [ ] Submit it empty. Focus moves to the summary, and each link lands in its field.
- [ ] Fill it in with the keyboard only, and with the browser's autofill.
- [ ] Reload in the middle. The answers are still there.
- [ ] Press Back. You are one step back, with your answers.
- [ ] Press the last button twice, quickly. Only one booking is made. Your server must check this too.
- [ ] After success, the page says what happens next.

---

## Feedback states

### The task

A screen that talks to a server can be ready, loading, slow, empty, broken or offline. Designers draw the first. Users meet all six.

### The theory: match the message to the wait

| Wait | Show |
|---|---|
| Under about 0.3 s | Nothing. A flash is worse than a pause |
| 0.3 to 10 s | The shape of the coming content, same height |
| Over 10 s | Words: it is slow, and here is something to do |
| Failed | What failed, what is safe, what to do |

These limits are common practice, not a standard. Whether skeletons *feel* faster is [disputed](https://builder.aws.com/content/3M2CqltW6KlyigfOOolCKaohj0D/stop-treating-a-spinner-as-a-default-design-loading-feedback-by-how-long-the-wait-is). Their sure benefit is that nothing jumps.

### Undo or confirm?

```
Can it be reversed?
  yes → do it now, offer Undo
  no  → does it hurt anyone but the user, or cost work?
          yes → confirm, naming the thing and the effect
          no  → do it, and say so
```

A dialog on every delete teaches people to press OK without reading.

### How it works

- One function, `show(state)`, sets the whole region. States cannot be half mixed.
- The region keeps the height of five rows in every state.
- When a row is removed, **focus moves to the next row**. If it falls back to the top of the page, a keyboard user must start again.
- The toast stays for ten seconds, and waits while the pointer or focus is on it. Control Z undoes as well, so people who cannot reach it in time have another way.
- A result people may read later stays on the page. Toasts are for things that may be missed.
- Dialog buttons name the result: "Keep the folder" and "Delete for everyone". The safe one comes first and gets the focus.
- Live regions are in the HTML from the start. Text put into a region created a moment ago is often not read. WCAG asks for [status messages that are announced without moving focus](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/status-messages.html).

### Failure modes

- **"No results" when the server failed.** People believe it. Keep empty and broken apart in the code.
- **Offline wipes the screen.** Keep the old content and say how old it is.
- **"Something went wrong."** Say what, and whether their work is safe.

### Acceptance criteria

- [ ] All six states have been seen on a phone, at the same height.
- [ ] Every error has an action. After a retry, focus is somewhere sensible.
- [ ] Undo restores the item in its old place.
- [ ] Unsent text is not lost by one press of Escape.

---

## Data tables

### The task

People look up, compare, find the exception, and act on several rows. If they never compare or act, a list may be enough.

### How it works

**It starts as a finished HTML table.** The script turns headings into buttons and adds checkboxes. Sorting moves rows that already exist.

**Sorting** puts a `<button>` in each heading and `aria-sort` on the sorted `<th>` only. The first order shows what needs attention.

**Numbers are right-aligned** with equal-width digits: `font-variant-numeric: tabular-nums`. Text is left-aligned.

**Quiet by default.** Only late rows have colour, and they also have a mark and the word "late".

**Selection** shows a bar over the bottom of the page, so rows never move under the pointer. It says what is selected *and what that means*: "4 wheels, 28.5 kg to lift". A row hidden by a filter is deselected, or an action would reach things nobody can see.

**The heading row sticks to the page.** `position: sticky` works inside the nearest scrolling box. A wrapper with `overflow-x: auto` is such a box, so the heading sticks to the wrapper and scrolls away with it. The demo has no wrapper: it drops two minor columns on tablets instead. If you must scroll sideways, give the wrapper a height, so it scrolls both ways.

**On phones the table becomes a list**, using CSS grid on each row. Changing `display` can make browsers forget that it is a table, so the roles are written out: `role="table"`, `row`, `cell`. Sorting moves to a select box.

### Failure modes

- **Filters give nothing and the page looks broken.** Say that no row matches, and offer to clear the filters.
- **"Select all" selects rows on other pages.** Say the number.
- **Thousands of rows.** Sort and page on the server. The behaviour stays the same.

### Acceptance criteria

- [ ] Sort, filter, select and act with the keyboard.
- [ ] The number of results is shown and announced.
- [ ] The heading row stays visible while scrolling.
- [ ] At 320 px every row shows its name, its state and its main number.
- [ ] After an action, the list, the counts and the page heading are all up to date.

---

## Testimonials and proof

### The task

The reader doubts you, and should. Everybody shows praise. What removes doubt is something that would be **awkward to show if it were false**: a number with a method, a bad review, a claim that can be checked.

### Six kinds, strongest first

1. **The thing itself**, before and after, measured the same way.
2. **The whole spread** of answers, including the bad ones, with how many were asked.
3. **A claim with its evidence** and a way to check it.
4. **A named failure** and what changed.
5. **A quote with context**: who, what they bought, what they paid, what they disliked.
6. **Logos.** Weak, and only with permission.

The order is our judgement. Before: *"Amazing service!", Sarah J.* After: *"They came back four days later than you said, though."*

### Rules

- Until it is real, label it as a sample **on the page**, or leave the section out.
- "71 were asked, 48 answered" is honest. "98% love us" without a base is not.
- Quotes stay in the customer's words. If you shorten, do not change the meaning.
- No carousel. Few people see the second slide.

### How it works

The comparison slider is a range input over two drawings, and the upper one is cut with `clip-path`. Give both drawings the same size and frame.

### Acceptance criteria

- [ ] Each quote, number and logo has a source and permission on file.
- [ ] Every percentage states out of how many.
- [ ] At least one piece of proof is not flattering.
- [ ] The slider works by keyboard, and both pictures have a text description.

---

## Footers

### The task

People reach the end because they finished, or because they did not find what they needed. Decide which, and answer it.

| Footer | For | Main thing |
|---|---|---|
| Help first | Services people depend on | Phone number, trouble today |
| The way there | Places | Directions, last entry, what if late |
| Credits | Magazines, films, projects | Who made it |
| Goodbye | One person | One sentence, one way to write |
| Opening hours | Shops | Open now? Until when? |

### How it works

Hours use `Intl.DateTimeFormat` with the shop's own time zone. A visitor abroad must not see "open" because of their own clock. Phone numbers are `tel:` links.

### Failure modes

- **Every page of the site is listed.** That is a site map. Keep the ten links people use.
- **"Open now" on a public holiday.** Keep a list of exceptions, or do not claim it.

### Acceptance criteria

- [ ] You can say in one sentence what this footer is for.
- [ ] Contact details are text, not a picture.
- [ ] Times are right for a visitor in another time zone.

---

## Exercises

1. A gym charges £9 a visit or £42 a month. Where is the break-even, and what should the page say at 4 and at 5 visits?
2. A list of files has a Delete button. Deleted files stay in a bin for 30 days. Confirm or undo?
3. The client wants "Loved by thousands". They have 212 customers. What do you write?

**Answers**

1. 42 ÷ 9 = 4.67. At 4 visits, pay each time (£36). At 5, take the month (£42, not £45).
2. Undo, because it can be reversed. Mention the bin in the message.
3. "212 customers since we opened." Add one of them, with permission. If the number feels too small, show something else, not a bigger number.

## Checklist

- [ ] The task is written down before the component is chosen.
- [ ] Keyboard, touch, 320 px, 200% zoom, reduced motion and no scripts are tested.
- [ ] Empty, one, many and very long content are tested.
- [ ] The demo's subject, drawings, palette and type are gone, and no invented proof is left.

## Sources

Opened: [disclosure navigation](https://github.com/w3c/aria-practices/blob/main/content/patterns/disclosure/examples/disclosure-navigation.html), [tabs](https://github.com/w3c/aria-practices/blob/main/content/patterns/tabs/tabs-pattern.html), [GOV.UK error summary](https://github.com/alphagov/govuk-design-system/blob/main/src/components/error-summary/index.md), [WCAG status messages](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/status-messages.html). Known only from search extracts or summaries: Creative Boom on trends, AWS Builder on skeletons, the gym contract study, [Baymard on inline validation](https://baymard.com/blog/inline-form-validation) and [on carousels](https://baymard.com/blog/homepage-carousel). Everything without a link is convention or our own judgement.
