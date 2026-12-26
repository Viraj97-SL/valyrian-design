# Components, part two: controls and working screens

Working pages in `assets/`: `buttons-and-controls.html`, `date-and-range-picker.html`, `combobox-and-multiselect.html`, `file-upload.html`, `chat-interface.html`, `kanban-board.html`, `calendar-planner.html`, `map-and-list.html`, `onboarding-flow.html`, `settings-and-profile.html`. Part one, `components.md`, covers navigation, cards, pricing, forms, states, tables, proof and footers.

## In short

- Start from the native element. Restyle a real `<button>`, `<input>` or `<select>` before you build one from a `<div>`.
- A switch acts at once. A checkbox is part of an answer you send later. A switch's label never changes when it is flipped.
- Every button needs seven states: rest, pointer over, focus, pressed, working, done, unavailable. Unavailable says why.
- Pickers should know something. A calendar that shows which dates are good beats one that only shows dates.
- People know things by other names. Search the other names too, and say which one matched.
- Anything you can drag must also work with a plain press and with keys. The first is WCAG 2.5.7 (level AA), the second is 2.1.1 (level A).
- Give every move an undo. Say each result in one short sentence that screen readers also get.
- One bad file, one lost connection or one full column must not stop the rest.
- Long answers can be stopped, resumed and checked. Read them out once, when finished.
- Save a group of related choices with a button. Save a single independent setting at once.
- Pressable things are about 44 px. The minimum in WCAG 2.2 is 24 px, or enough space around them.

## The problem this chapter solves

A walker with five dog clients opens a booking tool. It has a perfect week grid. Four grey boxes overlap on Wednesday at nine. Nothing says that this is a problem, because the component does not know that a person has two hands. She finds out on the pavement.

The grid was finished. The *component* was not. A finished component knows three things that a picture of one does not:

```
the rule      three leads at most; the jar holds eight; frost kills this plant
the failure   the line drops, the column is full, the file is the wrong kind
the way back  undo, retry, change an answer, put it back
```

These ten pages differ in look on purpose. Copy the behaviour. Then find the rule, failure and way back in your own subject, and let the picture come from there.

### Four ideas used on every page

**One source of truth.** *State* is what the page knows at this moment: what is chosen, what is open, what is sent. Keep it in one place, and draw everything from it. Change the state first, then redraw. In `buttons-and-controls.html` one function, `draw()`, reads every control and paints the globe. No control can disagree with the picture, because no control paints anything itself.

**Two kinds of focus.** *Focus* is the place that receives key presses. In a grid of 60 days you do not want 60 Tab stops. There are two answers:

| Method | How | Used in |
|---|---|---|
| Roving `tabindex` | One item has `tabindex="0"`, the rest `-1`. Arrow keys move real focus | Calendar grid |
| `aria-activedescendant` | Focus stays in the text field. The attribute holds the `id` of the highlighted option | Combobox |

Use the second only when people must keep typing while they choose.

**Never drop focus.** Removing, moving or hiding the focused element sends focus to the top of the page. Before you remove something, decide where focus goes: the next item, the one before it, or the control that adds more.

**`aria-disabled` before `disabled`.** A `disabled` button cannot be focused, so keyboard users cannot reach it to learn why. `aria-disabled="true"` keeps it reachable. Your script must then refuse the press and give the reason.

---

## Buttons and controls

**Page:** `buttons-and-controls.html`, a snow globe run by its own control panel.

### When to use which

| Question to the person | Control | Not this |
|---|---|---|
| Do it now | Button | A link styled as a button |
| Go there | Link | A button that changes the address |
| On or off, applies at once | Switch | A checkbox and a Save button |
| Yes or no, sent later | Checkbox | A switch |
| Some of these | Checkboxes, with a parent for "all" | A multi-select box for five items |
| One of two to four short words | Segmented control | A menu that hides three words |
| One of several longer answers | Radios | Segments that wrap |
| About this much | Slider with a readout | A number field |
| Exactly this small number | Stepper you can also type in | A slider |

### How it works

Every control here is a native input. The segmented control is three radios. The switch is a checkbox with `role="switch"`. So arrow keys, labels, form submission and voice control work before any script runs.

```html
<label class="switch"><span>Lights on</span><input type="checkbox" role="switch"></label>
```

The [ARIA guide](https://www.w3.org/WAI/ARIA/apg/patterns/switch/) stresses that the label must stay the same in both states. "Lights on, off" is clear. A label that flips from "Turn on" to "Turn off" is announced as nonsense.

A *parent checkbox* has a third state. Set it from script with `all.indeterminate = true`; there is no HTML attribute for it.

**The strong idea is one material.** Knobs are snowballs, tracks are troughs, and filled parts are snow. Choose one material or object from your subject and let it explain track, fill and knob. Do not decorate each control separately.

**Focus ring.** It is drawn outside the shape with an offset, and it does not replace the button's own shadow. If you write `:focus-visible { box-shadow: … }`, repeat the original shadow in the same rule or the button will jump.

### What to change

The properties at the top, then the material. Check four contrasts: text on its fill, knob on track, track on page (3:1 for anything needed to recognise the control), and the focus ring on every surface.

### Failure modes

- **Nobody can tell on from off.** Colour is the only difference. Move the knob and change the fill.
- **The button changes width when it says "Working".** Fix the width before you change the words.
- **Two orders are placed.** The second press arrived before the reply. Ignore presses while busy.
- **On a phone the picture has scrolled away.** The globe is sticky there, so cause and effect stay together.

### Acceptance criteria

- [ ] Every control works with keys alone and shows where focus is.
- [ ] Each state can be told from its neighbours in a black-and-white screenshot.
- [ ] Unavailable buttons can be focused, and say why.
- [ ] Limits hold when a number is typed, not only when it is stepped.

---

## Date and range picker

**Page:** `date-and-range-picker.html`, a cabin for moth watching. Moths prefer dark nights, so each date shows its moon.

### When to use

Use a calendar when the choice depends on the calendar: weekdays, gaps, a stay, better and worse days. When people already know the date, such as a birthday, use typed fields. The [GOV.UK date input](https://design-system.service.gov.uk/components/date-input/) is meant for exactly those dates.

### How it works

**Two ways in, one set of rules.** The typed fields are native `<input type="date">`. Typing and pressing both end in `choose(day)`. If the rules lived in the click handler, a typed date could book a taken night.

**Dates are whole numbers.** The page counts days since 1970 in UTC. Tomorrow is `n + 1`. Adding 86,400,000 milliseconds to a *local* time gives the wrong day twice a year, when the clocks change.

```js
const num = (y, m, d) => Date.UTC(y, m, d) / 864e5;   // a day number
num(2027, 3, 1) - num(2027, 2, 1);                    // 31, the nights in March
```

**A night is not a day.** Arriving on the 4th and leaving on the 7th is three nights: 4, 5, 6. So the leaving day may be a night that someone else has booked. Pickers that test it like any other day lose bookings.

**Keys.** Arrows move by a day or a week. Home and End go to the ends of the week. Page Up and Page Down change the month and keep the day where they can. This follows the [ARIA date picker examples](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/). Enter chooses. Escape clears.

**The picker gives an opinion.** "Darkest two nights" does the search for you. Your version might say cheapest, driest or least crowded.

### What to change

`taken()` is a stand-in for your bookings. `RATE` and `MAX` are the rules. The moon is computed from a known new moon and an average month, so it can be half a day out; replace `moon()` with whatever makes one of *your* dates better.

### Failure modes

- **Past and taken days look the same.** Fade the first, cross out the second.
- **The range jumps over a booking.** Test every night between the ends, then name the one that blocks.
- **"Invalid range."** Say it: "Fri 8 Jan is taken, so a stay from Sun 27 Dec must end by then."
- **Moving over dates loses focus.** The table was rebuilt. Change classes only; rebuild when the month changes.

### Acceptance criteria

- [ ] A stay can be booked by typing only, by keys only and by touch only.
- [ ] Across a clock change, the number of nights is right.
- [ ] Each day's name includes the weekday, the full date and what makes it good or bad.
- [ ] Month arrows move by the number of months on screen.

---

## Combobox and multi-select

**Page:** `combobox-and-multiselect.html`. Spices fill a jar, one layer each.

A *combobox* is a text field joined to a list of choices. A *token* is a small removable label for something already chosen.

### When to use

About fifteen options or more, or options with several names. For seven or fewer, show radios or checkboxes. For a medium list of plain words, `<select>` is quicker to build and opens the phone's own picker.

### How it works

**The list comes from plain HTML.** The page holds a `<select>` and a set of checkboxes. The script reads its data from them and hides them. Without scripts, the form still works.

**Ranking matters more than looks.** The order is: name starts with the letters, a word in it starts with them, another name starts with them, then anything else. When another name matched, the option says so: "Cumin, also called jeera".

**Keys**, following the [ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/):

| Key | What it does |
|---|---|
| Down, Up | Open the list, move through it |
| Enter | Take the highlighted option. In the multi-select the list stays open |
| Escape | Close the list, and on a second press clear the text |
| Backspace in an empty field | First press marks the last token, second removes it |

That two-step Backspace is our convention, not a standard. One stray key should not remove a choice.

**The choices are the picture.** Tokens in a field push the typing area about. Here each name stands beside its own layer, so the list of choices is also the result.

**`isComposing`.** People who write Japanese, Chinese or Korean press Enter to confirm a character. Check `event.isComposing` and do nothing while it is true.

### What to change

The options and their `data-also` names. Take those from your search logs: they hold the words people really use.

### Failure modes

- **Clicking an option closes the list and picks nothing.** Pressing moved focus, which fired `blur`. Prevent the default of `mousedown` on the list.
- **The status message is hidden under the list.** Put it above the field.
- **"No results"** and nothing else. Offer to add the word, or suggest another.
- **The highlighted option scrolls out of sight.** Scroll the list, never the page.

### Acceptance criteria

- [ ] With a screen reader you hear the option's name, whether it is chosen, and the count after each change.
- [ ] An option can be found by at least one name that is not on the label.
- [ ] Removing the third of five tokens leaves focus on a neighbour.
- [ ] The limit is announced when it is reached, and nothing is lost.

---

## File upload

**Page:** `file-upload.html`. Photographs turn blue as they arrive, like sun prints.

### When to use

Only when a file is needed. The [GOV.UK guidance](https://design-system.service.gov.uk/components/file-upload/) is firm on this. If you have the file from an earlier step, offer it again.

### How it works

**The drop area is a label.** A `<label>` around a real file input gives you pressing, tapping and keyboard use. Dropping and pasting are extras on top.

**Drop anywhere.** The page listens on the window. A file that misses a small box would otherwise open in the tab and replace the page. *Counting* `dragenter` and `dragleave` matters, because both also fire for every child element.

**Each file has its own life:**

```
waiting → sending → received
             ↓  ↑
       paused / failed (keeps what has arrived)
```

Two are sent at a time, in order. Pressing "Try again" continues; it does not start over. For real resuming, the server must accept a file in parts.

**Refusals teach.** "Holiday.heic is HEIC, the iPhone format. Export it as JPEG and add it again." The good files carry on meanwhile.

**Progress is real.** Use `XMLHttpRequest` and its `upload.onprogress`. A bar that runs on a timer is a lie, and people learn that quickly.

### What to change

Replace `send()`. Keep its four arguments: the file, and what to do on progress, on success and on failure. Check type and size again on the server, because the browser's check is only a courtesy.

### Failure modes

- **Choosing the same file twice does nothing.** Clear the input's `value` after reading it.
- **A file name breaks the page.** It is somebody else's text. Insert it with `textContent`, never `innerHTML`.
- **Memory grows.** Each preview from `createObjectURL` stays until you call `revokeObjectURL`. In a long-lived app, release it when undo is no longer possible.
- **Every percent is read aloud.** Announce arrivals and failures only.

### Acceptance criteria

- [ ] Add ten files, two of them wrong: eight upload, two are explained by name.
- [ ] Cut the connection at half: progress is kept, and one press continues.
- [ ] Removing a file can be undone for about ten seconds, and it stays if focus is on it.
- [ ] Everything works without dragging.

---

## Chat interface

**Page:** `chat-interface.html`. It answers questions from the manual of a sewing machine, and points at the part.

### When to use

When people have a question in their own words and the answer is spread over documents. Do not use it in place of a button. "Cancel my order" is a button.

### Theory: trust comes from checking

A fluent answer sounds equally sure when right and wrong. The reader cannot hear the difference, so the interface must provide it. Three things help:

1. **A source beside each claim**, that opens the exact passage, not just the document.
2. **A limit said aloud.** "The manual does not cover that, so I will not guess."
3. **Control.** Stop, carry on, ask again.

On this page the source is also shown on the drawing. A page number becomes a place you can put your finger.

### How it works

**Streaming means text arriving in pieces.** The whole answer is drawn again from its data at each step. A half-written list is therefore already a list, and nothing changes shape when it is finished.

**Follow only if the reader is following.** If they are within about 140 px of the end, keep the newest words in view. If they scrolled up, leave them there and offer "Go to the newest answer". Being dragged away from a sentence is the most common complaint about chat.

**Screen readers get the answer once.** The log is `aria-live="off"`. When the answer ends, its text goes into a separate `role="status"` element. Otherwise each word interrupts the last. Status messages without moved focus are WCAG 4.1.3.

**One button, two jobs.** Ask becomes Stop. But Enter never presses Stop, because people type their next question while waiting. The text they are typing stays.

**Broken is not finished.** When the line drops, the text so far stays, a sentence says it is incomplete, and one press gets the rest.

### What to change

`answer()` takes blocks and a word count. Replace its timer with your stream, and call `render()` as pieces arrive. Never put model output into `innerHTML` without escaping it; here `esc()` runs first.

### Looks to avoid

Sparkles, a glowing orb, a purple wash, a robot face, "How can I help you today?", three bouncing dots, and both sides in bubbles. The questions here are slips of paper. The answers are plain type, because they are the content.

### Failure modes

- **A citation that proves nothing.** It opens a 40-page file. Open the passage and mark the words.
- **Stop throws the text away.** Keep it.
- **The box is covered by the phone keyboard.** Set `interactive-widget=resizes-content` and test on a device.

### Acceptance criteria

- [ ] Stop works before the first word, during the answer and after a retry.
- [ ] Scrolling up during an answer never moves the page.
- [ ] An out-of-range question gets an honest no and a next step.
- [ ] Every factual claim has a source that opens in one press.

---

## Kanban board

**Page:** `kanban-board.html`. Carousel animals are primed, painted and gilded. Moving the card changes the animal.

A *kanban board* shows work as cards in columns, one column for each stage. Its strength is the limit on each column, which shows where work is stuck.

### When to use

Between about 5 and 50 pieces of work that pass through the same few stages. If items have dates, use a calendar. If they have ten fields each, use a table.

### How it works

**Three ways to move, one function.** Drag, press the handle and choose a stage, or focus the handle and use arrow keys. All end in the same `commit()`, which saves, counts and announces.

| Input | How it starts |
|---|---|
| Mouse | Anywhere on the card, after 6 px of movement |
| Finger | The handle only, so swiping the card still scrolls |
| Keys | Focus the handle, then arrows. Enter lists the stages |

The list of stages is not an extra. [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) asks for a way to do it by plain pressing, and names a task board as an example. Keyboard support alone does not meet it, because many people use touch without a keyboard.

**`touch-action: none` goes on the handle only.** On the whole card it would stop the page from scrolling under a finger.

**The rule is visible.** Two painters means two animals. A full column turns colour as you hover over it and says why.

**FLIP moves the neighbours.** Record where each card is, change the page, then animate each one from the old place to the new. The name stands for First, Last, Invert, Play.

**Undo stores whole boards.** Each step keeps a small object with the order of every column. This is simpler than reversing each kind of move.

### What to change

The stages, the limit in `data-max`, and what changes on the card. In the page, each column sets colours as custom properties and the SVG only asks for them. In your product the change might be a ticked step, a stamped date or a filled outline.

### Failure modes

- **A keyboard move loses focus.** Moving a node in the page drops it. Call `focus()` again.
- **The column header says 3 and there are 4 cards.** Count from the page state after each move.
- **Two people move the same card.** Send the move, not the whole board, and show who won.

### Acceptance criteria

- [ ] Move a card across all columns with a mouse, one finger, single presses and arrow keys.
- [ ] Escape during a drag puts the card back.
- [ ] A full column refuses, and says why in words.
- [ ] Every move can be undone, in order.

---

## Calendar planner

**Page:** `calendar-planner.html`. A dog walker's week. A long walk is a long dog.

### When to use

When length, gaps and clashes matter. If people only need to know what is next, show a list. The page has both, because on a phone the list is often better.

### How it works

**Time runs sideways.** Each day is a lane. Position and width come from two numbers, in minutes:

```css
left:  calc(var(--start) / 720 * 100%);   /* 720 minutes from 7:00 to 19:00 */
width: calc(var(--length) / 720 * 100%);
```

**Overlaps get rows.** Sort by start. Put each walk in the first row whose last walk has ended, or open a new row. This greedy method always uses the smallest number of rows.

**A clash is a sentence.** The page counts how many dogs are out at each start time. Above three it says "4 dogs at 9:00" beside the day.

**Steps of 15 minutes.** Everything snaps to them. Dragging, stretching and keys all do, so times never read 9:07.

**A finger rests before it lifts.** After 260 ms the dog is picked up. A quick swipe scrolls the week instead.

**The form does everything dragging does.** Press a dog to edit day, start and end. This is the way in for precise times, and for anyone who cannot drag.

### What to change

`LEADS`, `MIN`, `SNAP` and the hours. Keep times as minutes in a local day, and store the time zone with the appointment. A walk at 9:00 stays at 9:00 when the clocks change.

### Failure modes

- **Short events cannot be read.** Set a minimum length, or put the name outside the shape as here.
- **One key press is one undo.** Ten presses to move two and a half hours should be one step back. The page groups a burst of keys.
- **Yesterday's line.** The marker for now must move while the page is open, and vanish in other weeks.

### Acceptance criteria

- [ ] Move, stretch, add, edit and remove with keys alone.
- [ ] A clash appears and disappears as walks move.
- [ ] Each item's name includes day, start, end and length.
- [ ] The list view holds the same facts.

---

## Map and list

**Page:** `map-and-list.html`. Ten benches in an invented town.

### When to use

When position changes the choice: near me, on my way, by the river. If people choose by price or name, the list is enough. Ask whether anyone would decide differently after seeing the map.

### How it works

**One value, two views.** `open` holds the chosen bench. The list and the pins are both drawn from it. The same is true for the filter.

**The list is the main route.** It is sorted by distance and holds every fact. Pins are for pointers. They have `tabindex="-1"` and `aria-hidden`, so the keyboard does not walk through everything twice.

**The map moves only when it must.** If the chosen bench is in view, nothing pans. If not, it is centred.

**The map never traps the page.** A plain wheel scrolls the page. Ctrl with the wheel, or a pinch on a trackpad, zooms. Buttons zoom too, and pressing an empty spot brings it to the middle, so dragging is not needed.

**Pins keep their size.** They sit inside the scaled map and are scaled back by `1 / k`.

**Filtered pins shrink and fade.** They do not disappear, so the town keeps its shape.

### What to change

This map is a drawing. For a real one, use a tile library and keep the state model. Tell people when you ask an outside server for tiles, because it learns where they look.

### Failure modes

- **Pins overlap.** Group them, or zoom to fit.
- **On a phone the map is a separate tab.** Then the two are never seen together. Here the map stays on top and the list runs under it.
- **"Search this area" appears by itself and changes the list.** Offer it; never do it unasked.

### Acceptance criteria

- [ ] Every task can be done from the list alone.
- [ ] Choosing in one view marks the other and brings it into sight.
- [ ] The map can be moved and zoomed without dragging.
- [ ] No result is explained, with one press to loosen the filter.

---

## Onboarding flow

**Page:** `onboarding-flow.html`. Three questions, and you leave with a plant that suits your window.

### When to use

When the product needs to know something before it can be useful. If a good default exists, use it and skip the questions. A tour of buttons is not onboarding: people forget it before they need it.

### Theory: effort needs a return

Each question costs effort. People stop when the cost feels higher than the reward, and the reward is usually at the far end. So pay it back at every step. Here each answer changes the room, and the sprout grows. Ask only what changes the result. Before you add a question, write down which answer changes what. If none does, remove it.

### How it works

- **The start says what it costs and gives:** three questions, half a minute, one plant, no account.
- **Each question says why it is asked.** That is also where a privacy worry is settled.
- **Skip is always there** and still ends well, with the choice that suits most rooms.
- **The browser's Back button works.** Each step is a history entry. Answers are kept in `sessionStorage`, so a reload loses nothing.
- **Focus moves to the new question**, so a screen reader starts there.
- **It ends with the first real task done:** a calendar file for the first watering.

### What to change

The questions in the HTML, `match()` which turns answers into a result, and the last action. Pick the smallest thing that makes the product useful today.

### Failure modes

- **The result ignores the answers.** People notice at once. Write the rule first and the screens after.
- **An old link opens step 4 with nothing chosen.** `show()` sends it to the first unanswered question.
- **The Next button is grey and silent.** Leave it active and explain when it is pressed.

### Acceptance criteria

- [ ] Every question changes the result for at least one answer.
- [ ] Skip, Back, reload and an old link all lead somewhere sensible.
- [ ] The value arrives before any account is asked for.
- [ ] It can be finished in the time it promises.

---

## Settings and profile

**Page:** `settings-and-profile.html`. A bowling league. Your profile is a shirt.

### When to use each way of saving

This is the one decision that matters on a settings page.

| | Save with a button | Save at once |
|---|---|---|
| Choices depend on each other | Yes | |
| Other people see the result | Yes | |
| Each choice stands alone | | Yes |
| A mistake is easy to reverse | | Yes |
| Tell people | "Changes nobody else can see yet" | "Saved", in that row |

Mixing them in one group is the classic fault. People flip a switch, look for Save, and leave unsure.

### How it works

**The preview is the thing itself**, not a circle with initials. A long name is sewn smaller, never cut.

**The save bar appears only when something would be lost.** The browser also warns before leaving, and only then.

**The switch moves first and goes back if saving fails.** The row then says why. A switch must never show something untrue.

**Settings add up, so show the sum.** Four message switches are abstract. "About 4 texts a week" is something you can judge.

**Leaving is fair.** The page offers a pause first, then lists what will go and when, and focus lands on the safe button. Deletion is never hidden and never needs a phone call.

### What to change

`send()` for your request, and the numbers in `data-n`. Use measured averages, not hopes.

### Failure modes

- **"Enable push notifications" and nothing more.** Say what arrives and how often.
- **Forty settings in one list.** Remove those nobody changes. Each one is a decision you did not make.
- **A second switch depends on the first.** Put it under the first and explain why it is unavailable.

### Acceptance criteria

- [ ] It is clear, for each setting, whether it has been saved.
- [ ] Turn off the network and flip a switch: it returns and explains.
- [ ] Leaving with an unsaved shirt warns. Leaving without changes does not.
- [ ] Privacy settings say who can see it now, in a full sentence.

---

## Exercises

1. A theatre lets you choose seats for tonight. Which control, and which rule must it know?
2. Your board meets keyboard needs but has no list of stages. Does it pass WCAG 2.5.7?
3. A form has "Send me the newsletter" as a switch beside a Submit button. What is wrong?
4. Someone books 28 March to 30 March, and the clocks change on the 28th. How do you count the nights?

**Answers.** (1) A map of seats linked with a list, since position decides. Rules: seats together, and which are taken. (2) No. The rule is about pointers. Add pressing. (3) A switch promises to act at once, but Submit does the work. Use a checkbox. (4) Subtract day numbers: two nights. Dividing milliseconds of local time gives about 1.96, which rounds down to one.

## Checklist for any component

- [ ] What rule from the subject does it know?
- [ ] What does it say when that rule is broken?
- [ ] What is the way back?
- [ ] Works by mouse, one finger, single presses and keys.
- [ ] Focus is never lost. Results are announced once.
- [ ] Looks right with nothing, one, many and too many items.
- [ ] Readable with scripts off.

## Sources

Opened for this chapter. **Standards and official guidance:** ARIA Authoring Practices for [switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/), [combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) and the [date picker combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/); WCAG 2.2 explanations of [2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), [2.5.8 Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). These were read in the W3C source repositories. **Service guidance:** GOV.UK Design System on [date input](https://design-system.service.gov.uk/components/date-input/) and [file upload](https://design-system.service.gov.uk/components/file-upload/).

Numbers such as 6 px, 260 ms, 140 px, "fifteen options" and "5 to 50 cards" are our working values. They are convention, not research. Test them with your own users.
