# 6. Navigation, forms and states

## In short

- Show the main navigation on wide screens. On phones, keep the one or two busiest links visible and put the rest behind a button that says **Menu**.
- Mark the current page in words and with `aria-current="page"`. Keep the Back button and shareable URLs working.
- Ask only what you need to finish the task. Label above, hint next, field, error close by. A placeholder is not a label.
- Accept messy input. Strip spaces and hyphens; never clear what someone typed.
- Default validation: check on submit, focus a linked summary, repeat each message beside its field, and clear an error as soon as it is fixed. The server always checks again.
- Give every data view six states: loading, empty, sparse, full, error, stale. Never say "nothing here" while still loading.
- Delay loading indicators by about 250 ms. Keep old data on screen while refreshing, with its age.
- Prefer undo to confirmation. Use a native `<dialog>` for the rare question that must interrupt.
- Do not put anything important only in a message that disappears.
- Checkout: full price early, guest option, few fields, review, clear confirmation.

## The problem

Two people build the same booking page. In the first, the layout is lovely with sample data. Then a real person arrives. They type their card number with spaces and get "Invalid input". The form clears. They tap twice because the button did not react, and pay twice. The list of trips says "No trips" for three seconds before the trips appear. Their connection drops and the screen stays grey for ever.

None of this was visible in the design file, because the design file showed one moment: everything loaded, everything short, everything right. Real interfaces are mostly *other* moments. This chapter teaches those. We carry one fictional example through it: Aldane Ferries, a small island boat service.

## 1. Navigation

### What it must answer

Navigation answers three questions: *Where am I? What else is here? How do I get back?* Most redesigns improve the second and forget the others.

| Pattern | Good for | Weak when |
|---|---|---|
| Links across the top | 3 to 7 sections on a public site | Labels are long, or there are many sections |
| Side list | Tools with many areas, used all day | Phones; sites with four pages |
| Bottom bar on phones | 3 to 5 places visited constantly | Rare tasks; long labels |
| Menu button | Secondary links on phones | It hides the only route to the main task |
| Tabs | A few views of *one* thing | People must compare two of the views |
| Breadcrumbs | Deep catalogues reached from search | Flat sites |
| Links inside a page | Long reference pages | Short pages |

A Nielsen Norman Group study from 2015, with 179 people on six sites, reportedly found that hidden navigation was used much less than visible navigation, above all on desktop. Menu buttons are more familiar today, so the exact gap may have changed. The reason has not: **what is hidden must be remembered, and nobody remembers what they never saw.** If there is room, show it.

Always write the word *Menu*. Three lines alone save about 40 pixels and cost certainty.

### A header that works without scripts

The list is always in the HTML. The script adds a class, and only then does the CSS fold the list away. If the script fails, everybody still has the links.

```html
<header class="site">
  <a class="site__home" href="/">Aldane Ferries</a>
  <a class="site__main" href="/book">Book</a>
  <button class="site__toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
  <nav id="site-nav" aria-label="Main">
    <ul>
      <li><a href="/today" aria-current="page">Today’s boats</a></li>
      <li><a href="/timetable">Timetable</a></li>
      <li><a href="/access">Access and luggage</a></li>
      <li><a href="/contact">Contact</a></li>
    </ul>
  </nav>
</header>
```

```css
.site { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.25rem; padding: 0.75rem 1rem; }
.site a, .site__toggle { display: inline-flex; align-items: center; min-height: 2.75rem; }
.site__home { margin-inline-end: auto; }
.site ul { display: flex; flex-wrap: wrap; gap: 0 1.25rem; margin: 0; padding: 0; list-style: none; }
.site [aria-current="page"] { font-weight: 700; text-decoration-thickness: 3px; }
.site__toggle { display: none; padding-inline: 1rem; font: inherit; }

@media (max-width: 48rem) {
  .js .site__toggle { display: inline-flex; }
  .js .site__toggle[aria-expanded="false"] + nav { display: none; }
  .site nav { flex-basis: 100%; }
  .site ul { flex-direction: column; }
}
```

```js
document.documentElement.classList.add('js');

const toggle = document.querySelector('.site__toggle');
const setMenu = (open) => toggle.setAttribute('aria-expanded', String(open));

toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));

document.querySelector('.site').addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
  setMenu(false);
  toggle.focus(); // Otherwise focus is lost inside the hidden list.
});
```

`aria-expanded` tells a screen reader whether the list is open, and the CSS reads the *same* attribute. One source of truth means the look and the announcement cannot disagree. Do not add `role="menu"`: that role promises the arrow-key behaviour of a desktop application menu.

### URLs are part of navigation

If a filter, tab or search changes what is shown, put it in the address: `/timetable?day=sat&bikes=yes`. Then Back works, a link can be sent to a friend, and a refresh loses nothing.

### Search

Add search when people arrive knowing a name, or when browsing cannot reach everything in a few guesses. Forty pages with good groups may not need it. Four hundred products do.

```html
<search>
  <form action="/search" method="get">
    <label for="q">Search timetable and help</label>
    <input id="q" name="q" type="search" enterkeyhint="search">
    <button type="submit">Search</button>
  </form>
</search>
```

A plain `get` form gives you a shareable URL for nothing. On the results page: repeat the query in an editable box, say how many results there are, and show *why* each result matched. Forgive typing mistakes. Never show a blank page for zero results; say what was searched and offer the nearest useful thing.

> No results for “bycicle”. Showing results for **bicycle** instead.

## 2. Forms, end to end

### Before the first field

A form is a conversation in which one side cannot ask "what do you mean?" So test each question before you design it:

1. What will we *do* with this answer? If nobody knows, remove the question.
2. Do we already have it, or can we work it out? A postcode lookup removes four fields.
3. Can it wait until after the main task?
4. Will everybody have an answer? Not everyone has a surname, a mobile phone or a fixed address.

Baymard's checkout research reports that average checkouts contain many more fields than an efficient one needs. Whatever the exact number, each field is one more chance to stop.

### Anatomy of a field

```
Email address                    <- label: always visible, short
We send the ticket here          <- hint: only if most people need it
+--------------------------+
|                          |     <- box: width suggests the length of the answer
+--------------------------+
Enter your email address         <- error: what is wrong, how to fix it
```

Labels go **above** the field. There they stay visible while typing, have room to be translated, and line up on a phone. A placeholder disappears when typing starts, is often too pale to read, and can be mistaken for an answer. (Some published guidelines allow a placeholder as an *extra* example. GOV.UK advises against it altogether. A hint does the job without the risk.)

One column is the safe default, because the eye never has to choose which way to go. Put fields side by side only when they are one answer, such as an expiry month and year.

Mark whichever is rarer. If two of nine fields are optional, write "(optional)" on those two. An asterisk needs explaining.

### Choose the right control

| Answer | Control | Avoid |
|---|---|---|
| One of 2 to about 7 | Radio buttons, all visible | A select box that hides three options |
| One of many | Select; or search with suggestions for 20 or more | Radio wall |
| Several of some | Checkboxes | Multi-select list box |
| On or off, takes effect at once | Switch | Switch inside a form with a Save button |
| A date everyone knows, such as birth | Three short text fields | Calendar that starts at this month |
| A date near today | Native date field or calendar | Three selects |
| A number used in arithmetic | `inputmode="numeric"` text field | A slider for exact values |
| A code, card or phone number | Text field with `inputmode` | `type="number"`: it drops leading zeros and changes on scroll |

### The whole form

```html
<main>
  <h1>Who is travelling?</h1>

  <div id="errors" class="errors" tabindex="-1" role="group" aria-labelledby="errors-title" hidden>
    <h2 id="errors-title">There is a problem</h2>
    <ul></ul>
  </div>

  <form id="booking" action="/book/passengers" method="post">
    <!-- The server writes a new value each time it renders the page. It uses
         it to recognise the same booking arriving twice. -->
    <input type="hidden" name="request_id" value="from-the-server">

    <div class="field">
      <label for="name">Full name</label>
      <input id="name" name="name" autocomplete="name" spellcheck="false"
             required aria-describedby="name-error">
      <p class="error" id="name-error"></p>
    </div>

    <div class="field">
      <label for="email">Email address</label>
      <p class="hint" id="email-hint">We send the ticket here</p>
      <input id="email" name="email" type="email" autocomplete="email" spellcheck="false"
             required aria-describedby="email-hint email-error">
      <p class="error" id="email-error"></p>
    </div>

    <div class="field">
      <label for="seats">Number of passengers</label>
      <p class="hint" id="seats-hint">Up to 8, including children</p>
      <input id="seats" name="seats" class="short" inputmode="numeric"
             required aria-describedby="seats-hint seats-error">
      <p class="error" id="seats-error"></p>
    </div>

    <fieldset class="field" aria-describedby="ticket-error">
      <legend>Ticket</legend>
      <label class="choice"><input type="radio" id="ticket" name="ticket" value="single" required> Single, £9 each</label>
      <label class="choice"><input type="radio" name="ticket" value="return" required> Day return, £14 each</label>
      <p class="error" id="ticket-error"></p>
    </fieldset>

    <button type="submit">Continue to payment</button>
    <p id="form-status" role="status"></p>
  </form>
</main>
```

```css
.field { max-width: 30rem; margin: 0 0 1.75rem; padding: 0; border: 0; }
.field > label:not(.choice), legend { display: block; padding: 0; font-weight: 650; }
.hint, .error { margin: 0.25rem 0; }
.hint { color: #4b5563; }
.error { color: #b3261e; font-weight: 600; }
.error:empty { display: none; }

.field > input {
  box-sizing: border-box; width: 100%; min-height: 2.75rem; padding: 0.5rem 0.75rem;
  border: 1px solid #6b7280; border-radius: 4px;
  font: inherit;            /* Under 16px, iOS Safari zooms in when the field is focused. */
}
.field > input.short { width: 5rem; }
.field > input[aria-invalid="true"] { border: 2px solid #b3261e; }
.choice { display: flex; align-items: center; gap: 0.75rem; min-height: 2.75rem; }
.choice input { width: 1.5rem; height: 1.5rem; margin: 0; }

.errors { max-width: 30rem; margin-block-end: 1.75rem; padding: 1rem 1.25rem; border: 3px solid #b3261e; }
.errors a { color: #b3261e; }
#booking button { min-height: 2.75rem; padding-inline: 1.25rem; font: inherit; font-weight: 650; }
:focus-visible { outline: 3px solid #0b57d0; outline-offset: 3px; }
```

Details worth noticing. The radio label wraps the input, so the whole row is a target. `fieldset` and `legend` give the group its question; without them, a screen reader user hears "Single, £9 each" and never learns *what* is being chosen. `autocomplete` lets the browser fill the answer, and WCAG 1.3.5 (AA) requires the purpose of common personal fields to be readable by software.

### Validation: when and how

**Validation** means checking an answer against rules. When to speak is a matter of manners:

- **While they type the first time:** no. "Not a valid email" after two letters is an interruption.
- **On leaving the field:** arguable. Baymard's testing reports that messages beside the field help, if they never appear early and vanish when fixed. GOV.UK advises against checking on leaving, because it can trouble slower typists. Use it for long forms and strict formats, if testing supports it.
- **On submit:** always. This is the simplest rule and a sound default.
- **After an error is shown:** check on every keystroke, so the message goes at the moment it is fixed.

Never disable the submit button until the form is correct. A dead button cannot explain what is missing.

```js
const form = document.querySelector('#booking');
const summary = document.querySelector('#errors');
const formStatus = document.querySelector('#form-status');
const pageTitle = document.title;

// Each rule returns a message, or an empty string if the answer is fine.
const rules = {
  name: (v) => (v ? '' : 'Enter your full name'),
  email: (v) => {
    if (!v) return 'Enter your email address';
    return /^\S+@\S+\.\S+$/.test(v) ? '' : 'Email address needs an @ followed by the provider, such as a company name';
  },
  seats: (v) => {
    if (!v) return 'Enter the number of passengers';
    return /^[1-8]$/.test(v) ? '' : 'Number of passengers must be between 1 and 8';
  },
  ticket: (v) => (v ? '' : 'Choose a single or a day return'),
};

const valueOf = (name) => String(new FormData(form).get(name) ?? '').trim();

function showError(name, message) {
  document.getElementById(`${name}-error`).textContent = message;
  const input = document.getElementById(name);
  if (input.type !== 'radio') input.setAttribute('aria-invalid', String(Boolean(message)));
}

function showSummary(errors) {
  const items = Object.entries(errors).map(([name, message]) => {
    const link = document.createElement('a');
    link.href = `#${name}`;
    link.textContent = message;
    link.addEventListener('click', (event) => {
      event.preventDefault();
      document.getElementById(name).focus();
    });
    const item = document.createElement('li');
    item.append(link);
    return item;
  });
  summary.querySelector('ul').replaceChildren(...items);
  summary.hidden = items.length === 0;
  document.title = items.length ? `Error: ${pageTitle}` : pageTitle;
  if (items.length) summary.focus();
}

function check() {
  const errors = {};
  for (const [name, rule] of Object.entries(rules)) {
    const message = rule(valueOf(name));
    showError(name, message);
    if (message) errors[name] = message;
  }
  return errors;
}

form.noValidate = true; // Our messages replace the browser's, but only if this script runs.

form.addEventListener('input', ({ target }) => {
  const shown = document.getElementById(`${target.name}-error`)?.textContent;
  if (shown) showError(target.name, rules[target.name](valueOf(target.name)));
});

let sending = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return; // A second press must not send a second booking.

  const errors = check();
  showSummary(errors);
  if (Object.keys(errors).length) return;

  sending = true;
  formStatus.textContent = 'Saving your details…';
  try {
    const response = await fetch(form.action, {
      method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' },
    });
    const result = await response.json();
    if (response.status === 422) { // The server found something we could not.
      formStatus.textContent = '';
      Object.entries(result.errors).forEach(([name, message]) => showError(name, message));
      showSummary(result.errors);
      return;
    }
    if (!response.ok) throw new Error(`Server answered ${response.status}`);
    location.assign(result.next);
  } catch {
    formStatus.textContent = 'We could not save your details. Nothing has been charged and your answers are still here. Check your connection, then continue again.';
  } finally {
    sending = false;
  }
});
```

What each part is for:

- **`noValidate` is set by the script.** Without the script, the browser's own checks still help. With it, people get one consistent set of messages.
- **The summary takes focus**, so keyboard and screen reader users learn at once that something went wrong, and each item leads to its field.
- **"Error:" is added to the page title**, a GOV.UK pattern, because the title is often read out first.
- **The server checks everything again.** Browser checks are a courtesy. Anyone can bypass them.
- **The button is not disabled while sending**, because disabling a focused button can drop keyboard focus. A flag ignores repeats, and the server recognises the same `request_id` arriving twice.

### Error messages

Say what happened, in the words of the label, and how to fix it. No blame, no codes, no jokes.

| Before | After |
|---|---|
| This field is required | Enter your full name |
| Invalid date | Return date must be after 14 May |
| Oops! Something went wrong | We could not reach the card company. You have not been charged. Try again in a minute. |
| Password does not meet requirements | Password needs at least 12 characters. You have 9. |

An answer that is understandable but untidy is not an error. `07700 900 123`, `07700-900123` and a trailing space all mean the same number. Clean it on the server.

### Long forms

Split when there are natural chapters, not to make pages look short. On each step: a heading that says what this part is, a Back link that keeps answers, and the place in the sequence ("Step 2 of 4") if the number is true. Save as people go. WCAG 3.3.7 (A) says not to ask for the same information twice in one process unless there is a real need.

## 3. The states of a view

Any region that shows data has more than one face. Draw all of these before calling the design finished:

```
            +---------+   data arrives   +--------+  refresh fails   +-------+
  start --> | loading | ---------------> |  full  | ---------------> | stale |
            +---------+                  +--------+ <--------------- +-------+
              |     |                    | sparse |     succeeds
     no items |     | request fails      | crowded|
              v     v                    +--------+
         +-------+ +-------+
         | empty | | error | -- try again --> loading
         +-------+ +-------+
```

**Loading.** Choose by how long the wait usually is. Under about 300 ms, show nothing. For a few seconds, show a short text or a **skeleton**: grey shapes in the places where content will be. Over ten seconds, show measured progress. A skeleton is only honest if its shapes match the real content, otherwise everything jumps. Whether skeletons really make waits *feel* shorter is disputed, so do not use one instead of making the page faster.

**Empty.** There are three kinds and they need different words:

| Kind | Say | Offer |
|---|---|---|
| First use | "Your trips will appear here after you book." | Book a trip |
| Cleared | "All caught up. No messages." | Nothing, or a look at the archive |
| No match | "No boats take bikes on Sunday." | Clear the bike filter; see Saturday |

**Sparse and crowded.** One item should not look lost, and four hundred need a way to narrow them. Test the longest name you can find, not "John Smith".

**Error.** Say what failed, what is safe, and what to do. Keep the rest of the page working.

**Stale.** Old data is usually better than no data, *if its age is visible*. A departure list that failed to update at 07:05 must say so.

```html
<section id="boats" aria-labelledby="boats-title">
  <h2 id="boats-title">Boats today</h2>
  <p id="boats-status" role="status"></p>
  <button id="boats-refresh" type="button">Refresh</button>
  <ul id="boats-list"></ul>
</section>
```

```js
const list = document.querySelector('#boats-list');
const note = document.querySelector('#boats-status');
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let updated = null;   // When we last had good data.
let current = null;   // The newest request, so a slow old one cannot overwrite it.

async function loadBoats() {
  current?.abort();
  const request = (current = new AbortController());
  let shownAt = 0;
  const indicator = setTimeout(() => {
    shownAt = performance.now();
    note.textContent = updated ? 'Checking for changes…' : 'Loading today’s boats…';
  }, 250);

  let message;
  let boats = null;
  try {
    const response = await fetch('/api/boats', { signal: request.signal });
    if (!response.ok) throw new Error(`Server answered ${response.status}`);
    boats = await response.json();
    updated = new Date();
    message = boats.length
      ? `Updated ${clock.format(updated)}`
      : 'No more boats today. The first boat tomorrow is in the timetable.';
  } catch {
    message = updated
      ? `Could not refresh. These times are from ${clock.format(updated)}.`
      : 'We could not load today’s boats. Refresh to try again, or call the boat office.';
  } finally {
    clearTimeout(indicator);
  }
  // Once an indicator is visible, keep it long enough to be read, not to flicker.
  if (shownAt) await wait(Math.max(0, 400 - (performance.now() - shownAt)));
  if (request.signal.aborted) return;

  if (boats) {
    list.replaceChildren(...boats.map((boat) => {
      const item = document.createElement('li');
      item.textContent = `${boat.time} to ${boat.to}`;
      return item;
    }));
  }
  note.textContent = message;
}

document.querySelector('#boats-refresh').addEventListener('click', loadBoats);
loadBoats();
```

Read the failure path. On the first load, it says what to do. Later, it leaves the old list alone and dates it. Because the message lives in an element with `role="status"`, screen readers announce it without moving anybody's focus. That is what WCAG 4.1.3 (AA) asks for.

## 4. Tables

Use a table when people compare values across rows *and* columns. If they read one item at a time, use a list.

- Text aligns left. Numbers align right with `font-variant-numeric: tabular-nums`, so digits line up and size is visible at a glance.
- Put the unit in the heading, not in each cell.
- Separate rows with space or a thin line. Full grids of borders compete with the numbers.
- Let the row header be the thing's name, and mark it `<th scope="row">`.
- On a phone, let the table scroll inside its own region, or show fewer columns. Turning rows into cards ends comparison, which was the reason for a table.

```html
<div class="scroller" role="region" aria-labelledby="fares-title" tabindex="0">
  <table id="fares">
    <caption id="fares-title">Fares from Pier 2, in pounds</caption>
    <thead>
      <tr>
        <th scope="col" aria-sort="ascending"><button type="button">Island</button></th>
        <th scope="col"><button type="button">Single</button></th>
        <th scope="col"><button type="button">Return</button></th>
      </tr>
    </thead>
    <tbody>
      <tr><th scope="row">Brannoch</th><td>12.50</td><td>19.00</td></tr>
      <tr><th scope="row">Little Holm</th><td>6.00</td><td>9.50</td></tr>
      <tr><th scope="row">Skarra</th><td>9.00</td><td>14.00</td></tr>
    </tbody>
  </table>
</div>
```

```css
.scroller { max-width: max-content; overflow-x: auto; }
.scroller table { border-collapse: collapse; }
.scroller caption { text-align: start; font-weight: 650; }
.scroller :is(th, td) { padding: 0.5rem 1rem; border-bottom: 1px solid #c9ced6; text-align: start; }
.scroller :is(td, thead th:not(:first-child)) { text-align: end; font-variant-numeric: tabular-nums; }
.scroller button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: inherit; font: inherit; }
.scroller [aria-sort="ascending"] button::after { content: " ↑" / ""; }
.scroller [aria-sort="descending"] button::after { content: " ↓" / ""; }
```

```js
const table = document.querySelector('#fares');
const compare = new Intl.Collator('en', { numeric: true }).compare;

table.tHead.addEventListener('click', ({ target }) => {
  const header = target.closest('button')?.closest('th');
  if (!header) return;
  const descending = header.getAttribute('aria-sort') === 'ascending';
  for (const th of table.tHead.rows[0].cells) th.removeAttribute('aria-sort');
  header.setAttribute('aria-sort', descending ? 'descending' : 'ascending');

  const text = (row) => row.cells[header.cellIndex].textContent;
  const body = table.tBodies[0];
  body.append(...[...body.rows].sort((a, b) => compare(text(a), text(b)) * (descending ? -1 : 1)));
});
```

`tabindex="0"` on the region lets keyboard users scroll it sideways. The accessible name tells them what they landed on.

## 5. Dialogs

A **modal dialog** blocks the page until it is answered. That is a strong thing to do to someone. Before using one, try these in order:

1. Do it, and offer **Undo**.
2. Show the question in place, beside the item.
3. Give it a page of its own, with a URL. Good for anything long.
4. A dialog: short, focused, needs the context behind it.

Do not open one on arrival, and do not open one from another.

```html
<button id="cancel-trip" type="button">Cancel this trip</button>

<dialog id="cancel-dialog" aria-labelledby="cancel-title">
  <form method="dialog">
    <h2 id="cancel-title">Cancel the 07:20 to Skarra?</h2>
    <p>You get £28 back within five days. Your places go to other passengers, so this cannot be undone.</p>
    <button value="keep" autofocus>Keep my trip</button>
    <button value="cancel">Cancel trip and refund £28</button>
  </form>
</dialog>
<p id="trip-status" role="status"></p>
```

```css
#cancel-dialog { max-width: min(28rem, calc(100vw - 2rem)); padding: 1.5rem; border: 0; border-radius: 6px; overscroll-behavior: contain; }
#cancel-dialog::backdrop { background: rgb(15 23 42 / 0.6); }
#cancel-dialog button { min-height: 2.75rem; padding-inline: 1rem; font: inherit; }
```

```js
const dialog = document.querySelector('#cancel-dialog');

document.querySelector('#cancel-trip').addEventListener('click', () => {
  dialog.returnValue = ''; // Escape must not repeat an earlier answer.
  dialog.showModal();
});
dialog.addEventListener('close', () => {
  if (dialog.returnValue !== 'cancel') return;
  document.querySelector('#trip-status').textContent = 'Trip cancelled. £28 will reach your card within five days.';
  // In the real page: send the request first, and announce only what the server confirmed.
});
```

`showModal()` gives you much for free: the page behind becomes inert, Escape closes, and focus returns to the button that opened it. You still choose where focus starts. Here it starts on the safe answer. The buttons repeat the consequence, because people read buttons and skip paragraphs. In this case "Cancel" alone would be a trap: cancel the trip, or cancel the dialog?

## 6. Notifications

Match the loudness to the need.

| Message | Where | Leaves by itself? |
|---|---|---|
| "Saved" | Beside the thing saved | Yes, it may |
| "Message deleted. Undo" | Near the bottom, `role="status"` | Only after a generous time, and pause on focus and hover |
| "Card declined" | In the form, where it is fixed | No |
| "No boats this afternoon: storm" | Top of every affected page | No, ends when the storm does |
| "You will be signed out in 2 minutes" | Dialog, with "Stay signed in" | No |

A small message that floats in and leaves is often called a **toast**. It is missed by people looking elsewhere, reading slowly or using a magnifier. So never put an error, or the only route to an action, in one. Use `role="alert"`, which interrupts a screen reader, only for urgent problems. `role="status"` waits its turn.

Ask for permission to send browser notifications after someone has asked for the benefit ("Tell me if this boat is late"), never on arrival.

## 7. Checkout

Everything above meets here, with money involved. Baymard's collected studies put average basket abandonment around 70%. Many of those people were only looking. The part you can repair is surprise, effort and doubt.

```
Basket            Details              Payment            Confirmation
full price,  -->  guest first,    -->  card fields,  -->  what was bought,
delivery cost,    few fields,          review above       number, next step,
edit in place     autofill             the button         how to change it
```

- **Price:** show the total with all fees in the basket. Repeat it on the last button: "Pay £28.00".
- **Account:** offer guest checkout first. Offer an account *afterwards*, when it costs one password.
- **Address:** one "Full name" field; lookup with a manual route; delivery address reused for billing by default.
- **Card:** one number field that accepts spaces, in the order printed on the card, with `autocomplete` values `cc-number`, `cc-exp`, `cc-name`, `cc-csc` and `inputmode="numeric"` where digits are expected. Say where to find the security code. In practice, use a payment provider's hosted fields: storing card numbers yourself brings heavy security duties.
- **Express payment** first, if you have it, because it removes the most fields.
- **Review:** WCAG 3.3.4 (AA) requires that legal and financial submissions can be reversed, checked or confirmed.
- **Failure:** "Your bank declined the card. You have not been charged. Try another card, or ask your bank." Keep everything else filled in.
- **Unknown result:** if the connection dies during payment, say "We are checking whether your payment went through. Please do not pay again." Then find out, using the same `request_id`.
- **Confirmation:** order number, what happens next, when, and how to change it. A page with a URL, not only a dialog.

Remove distractions from the payment page, but keep the logo link, help and terms. A page with no exit feels like a trap.

## Common mistakes

- **The layout only fits the sample data.** *Sign:* every name in the design is short.
- **"No results" flashes before the results.** The view treats "not loaded" as "empty". Keep them as separate states in code.
- **Focus disappears.** After closing, deleting or changing step, press Tab. If you start again at the top, move focus deliberately.
- **A select box for Yes and No.** *Sign:* two taps for a one-tap answer.
- **The success message is true too early.** "Booked!" before the server replied.
- **Icon-only navigation.** Cover the labels and ask someone to name the icons.
- **One generic catch-all error.** *Sign:* the same sentence for a full boat and a broken network.

## Exercises

**1.** A form has a disabled "Continue" button until all is valid. Users say it is broken. Explain, and fix it.

*Answer:* The button cannot say what is missing, and some assistive technology users may not discover it. Enable it. On press, list what is missing, link to each field and move focus to the list.

**2.** Your order list shows a spinner on each refresh, every 30 seconds. What is wrong?

*Answer:* It replaces useful data with nothing. Keep the list, refresh quietly, update the "Updated 14:02" text only when it matters, and mark the list as old if refreshing fails. Do not announce every quiet refresh to screen readers, or they will be interrupted twice a minute.

**3.** Write the empty state for a saved-recipes page on first use, and after a search with no match.

*Answer:* First use: "Recipes you save will be kept here. Tap the bookmark on any recipe." with a link to browse. No match: "None of your 12 saved recipes match ‘lentil’." with "Clear search" and "Search all recipes".

**4.** Undo or confirm? (a) archive an email, (b) send wages to 40 people, (c) delete a photo.

*Answer:* (a) Do it, with undo. (b) A review page with the total, the count and the date, then a button naming the action. (c) Move to a bin for 30 days and offer undo. Confirm only when emptying the bin.

## Checklist

- [ ] Main navigation is visible where it fits; the menu button says "Menu".
- [ ] The current page is marked. Back, refresh and shared links work.
- [ ] Every question has a use; optional ones are marked.
- [ ] Every field has a visible label, a suitable `inputmode` and `autocomplete`.
- [ ] Errors appear in a focused summary and beside the field. Nothing typed is lost.
- [ ] Double submission is harmless.
- [ ] Loading, empty (each kind), sparse, crowded, error and stale are designed.
- [ ] Tables have captions, header cells and aligned numbers, and scroll inside themselves.
- [ ] Dialogs are rare, start on the safe choice, close with Escape and return focus.
- [ ] No important message disappears by itself.
- [ ] The total price appears before details are asked for, and again on the pay button.
- [ ] The whole flow was completed with a keyboard, on a phone, and with the network turned off halfway.

## Sources

"Opened" means the text was read for this chapter. "Summary" means only an extract was read, so check the original before quoting a figure. The code is original and was run in Chromium.

- GOV.UK Design System: [validation](https://github.com/alphagov/govuk-design-system/blob/main/src/patterns/validation/index.md), [error summary](https://github.com/alphagov/govuk-design-system/blob/main/src/components/error-summary/index.md), [error message](https://github.com/alphagov/govuk-design-system/blob/main/src/components/error-message/index.md), [text input](https://github.com/alphagov/govuk-design-system/blob/main/src/components/text-input/index.md), [question pages](https://github.com/alphagov/govuk-design-system/blob/main/src/patterns/question-pages/index.md), [card details](https://github.com/alphagov/govuk-design-system/blob/main/src/patterns/payment-card-details/index.md). Opened.
- [Vercel, Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines). Opened.
- [Carbon, loading](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/patterns/loading-pattern/index.mdx) and [empty states](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/patterns/empty-states-pattern/index.mdx). Opened for the project's research notes.
- [WCAG 2.2 criteria source files](https://github.com/w3c/wcag/tree/main/guidelines/sc): 1.3.5, 3.3.1 to 3.3.4, 3.3.7, 4.1.3. Opened.
- [MDN, dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog). Opened in its source repository.
- [Nielsen Norman Group, hidden navigation study](https://www.nngroup.com/articles/hamburger-menus/) and [empty states](https://nngroup.com/articles/empty-state-interface-design). Summary.
- [Baymard, inline validation](https://baymard.com/blog/inline-form-validation) and [checkout](https://baymard.com/checkout-usability). Summary.
