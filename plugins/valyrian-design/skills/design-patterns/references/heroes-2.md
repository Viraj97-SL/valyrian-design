# Openings that do something

Eleven more patterns: seven openings, three type pieces and a gallery. Read [heroes.md](heroes.md) first for scale, quiet zones and the still-image test. This chapter adds one idea: **the first screen can answer a question instead of announcing an answer.**

## In short

- Ask what the visitor would do in the first ten seconds if they already trusted you. Put that on the first screen.
- They know what they need: search. The offer changes daily: calendar. Places connect: map. The result is visible: before and after. A person is the reason: letter. A fact can be worked out: live data.
- Every demo starts with something finished. Nobody has to press anything to see a good picture.
- One control, one result, within 100 milliseconds. That number is our own target.
- Use native controls: `input type="range"`, `input type="search"`, `dialog`, `button`. They bring keyboard, touch and screen reader support.
- Everything that can be dragged also needs a way without dragging (WCAG 2.5.7, level AA).
- Everything that moves by itself for more than five seconds beside other content needs a stop button (WCAG 2.2.2, level A).
- With scripts off, the words and a still picture must remain.
- Show how you know. A computed fact says what was assumed. An invented one says it is a placeholder.

| Visitor thinks | Demo | Skip it when |
|---|---|---|
| "Have you got...?" | `hero-search-first.html` | fewer than about 15 things |
| "Is this real?" | `hero-live-data.html` | the fact does not change what they do |
| "Will it work on mine?" | `hero-before-after.html` | the difference needs explaining |
| "Who are you?" | `hero-letter.html` | nobody will sign it |
| "What is the way there like?" | `hero-map.html` | place does not matter to the choice |
| "What is on tonight?" | `hero-calendar.html` | the offer is the same every day |
| "What are they like?" | `hero-stop-motion.html` | people come in a hurry |
| "What do they do?", in one word | `type-marquee-poster.html` | the words are long or must be read closely |
| "Take me along" | `type-on-path.html` | the shape has nothing to do with the words |
| "Does this look right to me?" | `type-variable-play.html` | one script and one typeface |
| "Show me all of them" | `image-gallery-lightbox.html` | fewer than six pictures |

## The problem

A bicycle repair shop has this first screen: "Welcome to quality you can trust", a photograph, a button that says "Learn more". The visitor came with a question: can you fix a bent wheel before Friday? The page makes them go and look for the answer. They must read a menu, guess a word and click.

Now the same shop opens with a sentence to finish: "My bike has a ..." and a field. Typing "bent wheel" gives "Two days, from £18. Bring it before noon." Nothing about the look has changed yet. The page has become useful sooner.

### Why it works

**It costs less to try than to read.** A visitor weighs effort against likely reward. A slogan promises a reward later. A field, a slider or a date gives it now.

**People believe what they produced themselves.** When you move a line and a grey yard turns green under your finger, you made the evidence appear. We state this as craft experience, not as a measured effect.

**It cannot be copied.** An interactive opening is made from your data: your apples, your river, your evenings. A competitor's logo does not fit on it.

### The danger: a toy

A toy responds but tells you nothing. Test with one sentence: "After using this, the visitor knows ___." If the blank stays empty, remove the control and keep the picture.

```text
           responds           does not respond
tells     | instrument       | statement       |
you       | (this chapter)   | (heroes.md)     |
something |                  |                 |
----------+------------------+-----------------+
tells     | toy              | decoration      |
nothing   |                  |                 |
```

## Four rules shared by all of them

**1. A finished first state.** The apples are all there before anyone types. The shadow is already falling in some city. This also protects people who never touch the control.

**2. One value drives the picture.** Keep one number or word as the truth and derive everything else from it. In the before-and-after it is `--cut`. In the map it is the kilometre. Problems start when a slider and a picture each remember their own position.

```js
function set(v) {                 // everything goes through here: keys, drag, buttons
  hero.style.setProperty('--cut', `${v}%`);
  cut.value = v;
  cut.setAttribute('aria-valuetext', `${100 - v}% garden`);
}
```

**3. Borrow the browser's scrolling, do not take it.** On a phone, a draggable picture can trap the page. `touch-action: pan-y` tells the browser: vertical swipes are yours, sideways ones are mine. The map also leaves the plain mouse wheel alone and zooms only with Ctrl or Cmd held.

**4. Say it in words too.** Each demo has a sentence that changes with the picture. It helps a screen reader user, and equally someone who does not understand the picture.

## The openings

### Search first

**When.** Directories, catalogues, help centres, anything people arrive at with a need in their own words.

**How it works.** The label and the field form one sentence in one size: "Find an apple that is ...". The list is ordinary HTML, so it exists without the script. The search is small and forgiving:

1. Drop words that carry no wish ("for", "a", "that").
2. Translate common words into the list's own ("sour" to "sharp").
3. Forgive one wrong or swapped letter in words of five letters or more.
4. If nothing has every word, show the closest and say so.
5. If a word means nothing here, name it: "We ignored 'jam'."

Fewer answers make larger fruit, because the space is free.

**Change.** Add an `li` with a sentence, and hidden synonyms in `data-also`. Watch real searches and add the words people use. Above a few hundred items, search on a server and keep the interface.

**Fails when** an empty result is a dead end, results jump on every letter (we wait 90 milliseconds), or the placeholder is the only label.

**Accept when** a misspelt word still finds the item, an impossible one gives a way forward, and a search can be shared as a link.

### Live data

**When.** Your subject has a true fact that can be calculated or measured: tides, daylight, queue length, today's harvest.

**How it works.** From the date, time and position of a city the page works out the height and direction of the sun. A metre-high post then throws a shadow of `1 / tan(height)` metres. At 45° that is one metre; at 20° it is 2.75. The digits stand on the square as blocks and their shadow follows the same rule. No network is used, so nothing can be down.

On a first visit the page picks a city where it is afternoon, because night has no shadows. The visitor can choose their own.

**Change.** Replace `sun()` with your own function and keep the pattern: a headline with the finding, a line of explanation, a control for "what if", a way back to now. If the number comes from a server, show its age, and design the stale and missing states.

**Fails when** the figure is a decoration ("12,847 happy customers"), when it is presented without its assumptions, or when it updates so often that nobody can read it. Once a minute is enough here.

**Accept when** you have checked the calculation against a trusted source. We compared ours with known cases: at the June solstice in London the noon sun should stand near 62°, and it gives 61.9.

### Before and after

**When.** One place, person or object changed, and both states can be shown from exactly the same spot.

**How it works.** Two full pictures lie on top of each other. The top one is cut open with `clip-path: inset(0 0 0 var(--cut))`. A transparent range input covers everything, so dragging, arrow keys and screen readers work. Three buttons, Before, Both and After, serve people who cannot drag.

The houses are one drawing used twice with different colour variables. That is the honest part: if the background moved, nobody would trust the foreground.

**Change.** With photographs, use a tripod, the same lens, and similar light. Put the date on each. Start the line off centre and give more room to the result.

**Fails when** the "before" was shot in bad weather on purpose (ours is a drawing and exaggerates; a photograph must not), when a label sits where the line hides it, or when the change is too small to see.

**Accept when** a fixed point, such as a chimney, does not move at all as the line passes over it.

### Letter

**When.** Trust in one person is the product: a doctor, a maker, a founder, a neighbour.

**How it works.** It is a letter, so it obeys letters: who writes, to whom, why, what they want, a name at the end. The only field is inside the greeting. Type your house number and four facts in the letter change, marked in honey yellow so that it is clear which parts were written for you. The street below shows the same thing as a picture.

**Change.** Write it as speech, then cut it by a third. Keep one crossed-out word or aside at most. Personalise only with what the reader has just told you. Using data they did not knowingly give feels like being watched.

**Fails when** the writer is a department, when the signature is a script font on a legal text, or when "Dear friend" is followed by a sales page.

**Accept when** the person it names would send it, unchanged, to someone they know.

### Map

**When.** The route or the arrangement is part of the decision: trails, campuses, venues, delivery areas.

**How it works.** The drawing is a fixed plane of 2400 by 1500 units. The camera is a centre point and a zoom, applied as one transform:

```js
plane.style.transform =
  `translate(${w / 2 - x * z}px, ${h / 2 - y * z}px) scale(${z})`;
```

Labels are HTML and undo the scale with `scale(calc(1 / var(--z)))`, so they stay readable. When zoomed out, only the first, last and current names remain.

There are three ways through: drag freely, paddle with a slider, or press "Next stop". The stops are written once, in the list below the map, and the map reads them from there. Without a script the pins are links to that list.

**Change.** Trace your own ground and leave out whatever does not help someone choose. Two or three kinds of thing are plenty. Real navigation still belongs to a map service; link to it.

**Fails when** the map is the only place with the information, when it swallows scrolling, or when every pin looks equally important.

**Accept when** a person who never touches the map can still plan the trip from the list.

### Calendar

**When.** The offer has a date: cinemas, kitchens, classes, services, exhibitions.

**How it works.** Five weeks begin on this week's Monday, so most of what you see lies ahead. A month grid shown on the 26th is mostly past. The chosen day gets wider and taller tracks:

```js
// column 2 chosen: 1fr 1.35fr 4.6fr 1.35fr 1fr 1fr 1fr
hero.style.setProperty('--cols', tracks(7, col, big));
```

Because the whole row and column grow, the grid stays a calendar. Past evenings are switched off but still visible. Below, one sentence states how long is left.

**Change.** `--big` and `--mid` set the contrast. Handle dates at noon, never at midnight: when clocks change, midnight plus 24 hours can land on the wrong day.

**Fails when** colour alone separates past from future, when small days are unreachable by keyboard (here, arrow keys walk through them), or when "today" is wrong for visitors in another time zone. For a real venue, calculate with the venue's zone.

**Accept when** you have tested the 1st, the last day of a month, 29 February, a Sunday, and a minute after opening time.

### Stop motion

**When.** The brand is handmade, patient or funny, and one character can carry the message.

**How it works.** Real stop motion shows a new photograph about 8 to 12 times a second instead of moving smoothly. Our script has one frame counter. Everything is a function of that number, so any frame can be drawn at any time. Three details make it feel touched by hand:

- **Holding.** Some parts change only every second or third frame.
- **Fixed errors.** Each frame has small mistakes from a table. True randomness would differ when you step back.
- **Lag.** The letter on the shell follows a little late, because it is loosely tied.

When stopped, the previous frame shows through as a ghost. The pause becomes part of the pleasure.

**Change.** Start with two extreme poses, then the ones between. Eight frames are enough for a walk.

**Fails when** smooth movement is mixed in, when the loop is so short that it nags, or when frames are large pictures that load one by one.

**Accept when** any single frame would make a good still.

## The type pieces

### Marquee poster

**When.** Three to five short words are actions, and each can move the way it means. Wash swings, rinse pours, spin runs, dry tumbles.

**How it works.** Every row is a **size container**, an element whose children can use its height as a unit. The letters are `119cqh`, so capitals fill the row at any window size. The sideways loop moves by exactly one copy: with four equal copies that is 25%, and the seam cannot be seen. Tall windows switch to a condensed face, since a wide one would lose half of each word.

Speed changes with `updatePlaybackRate()`. Changing the duration instead makes letters jump. The repeated rows are hidden from screen readers and the sentence stands once in the label.

**Fails when** prices or links travel, when all rows move the same way (it becomes wallpaper), or when stopping leaves cut-off words. Check the frozen state.

**Accept when** Stop is on the first screen and stays stopped after scrolling away and back. In a very short or heavily zoomed window it may sit one scroll lower.

### Text on a path

**When.** The words belong to a route, a thread, a road or a ride.

**How it works.** `textPath` sets text along a drawn line, and `startOffset` says where it begins. The cars are the same line, drawn thick, with dashes as long as the measured words. Therefore they bend with the track.

The scroll position is time, not distance. The timetable comes from height: `speed = √(2 × 9.8 × metres fallen)`, reduced a little for friction. It crawls over the top and rushes through the dip, and nobody drew the easing. The slider sets the page's scroll position, so there is still only one truth.

**Change.** Draw a new path and keep curves wider than about three letter heights. Tighter ones make letters collide on the inside. Make the sentence shorter than the smallest loop, or it runs into its own tail. Ours did, twice.

**Fails when** the text matters and exists only on the curve, or when a phone shows the whole path at a tiny size. Ours lets the picture follow the train.

**Accept when** the words can be read at three stopping points chosen at random.

### Variable type tuner

**When.** Two or more scripts or typefaces stand side by side and should look equally loud.

**The theory.** Font size is the height of an invisible box, not of the letter. Each font fills that box differently. A weight number is a position on one font's own scale, so 650 in one font is not 650 in another. In our example Sinhala at the same weight number has strokes 22% thinner than the English.

**How it works.** The page draws plain letters large on a hidden canvas and looks at the pixels. Height is the distance from baseline to the top of the ink. Stroke is twice the ink's area divided by the length of its outline: a line 100 long and 4 thick has area 400 and an outline of about 208, giving 3.8. Then it tries weights, halving the range twelve times, until both agree with the English. The result is CSS you can copy.

**Change.** Add a script by naming a font and a few letters without marks. Pick letters with a native reader.

**Fails when** the numbers are trusted more than eyes. Height for Latin is taken midway between x and H, which is a convention. The last word belongs to someone who reads the script.

**Accept when** a reader of each language agrees that no line looks like a footnote to another.

## The gallery

**When.** Ten to forty pictures with different shapes, to be scanned first and studied later.

**How it works.** The rows are justified by CSS alone. Each picture asks for a width of ratio × row height and grows in proportion to its ratio:

```css
.wall li { flex: calc(var(--r) * 10) 1 calc(var(--r) * var(--row)); }
.wall::after { content: ""; flex: 9999 1 0; }  /* keeps the last row small */
```

Worked example: ratios 1.5, 0.8 and 1.25 at a row height of 200 ask for 300 + 160 + 250 = 710. In 1,000 pixels, without gaps, each grows by 1.41 and all become 282 high.

The large view is a native `dialog` opened with `showModal()`. Focus stays inside, Escape closes it, and the page behind is out of reach. Arrow keys, buttons and a swipe move on. The small picture appears at once and the sharp one replaces it. On closing, focus goes to the last picture seen, not the first.

**Change.** For photographs, use `img` with `width`, `height`, `srcset` and real alternative text. Write captions that add what cannot be seen: when, where, how it was found.

**Fails when** captions appear only on hover, when the order jumps between columns as in many masonry layouts, or when the close button is a pale cross on a pale picture.

**Accept when** you can open, move three pictures on, close and continue, without a mouse and without losing your place.

## Before and after, as a brief

*Brief.* A town library wants people to use its tool-lending room.

*First attempt.* A photograph of a drill, "Borrow more, buy less", and a button.

*Second attempt.* The visitor thinks "Have you got a tile cutter?" That is the first row of the table. The hero becomes "I need to ___", a field, and drawings of tools hanging on a wall. Typing "tiles" leaves three tools and says which are in today. The blank test: "After using this, the visitor knows whether the tool is there." It passes. Nothing moves by itself, so no stop button is needed.

## Common mistakes

| You see | It means | Do this |
|---|---|---|
| "Try it!" beside the control | Nobody would know it is one | Make it look like a slider, field or button |
| Page cannot be scrolled past the hero on a phone | The picture takes all touches | `touch-action: pan-y` |
| Slider and picture disagree | Two sources of truth | One `set()` function |
| Empty frame until loaded | No first state | Put a finished one in the HTML |
| Great on a laptop, crowded at 900 pixels | Only two widths were checked | Look at 320, 900 and 2560 as well |
| Announcements never stop | A live region changes on every pixel | Announce the result, not the movement |

## Exercises

1. *A choir wants singers. Which opening, and what does the visitor know afterwards?* One answer: the calendar. "Thursday, seven o'clock, we are learning a round. You can come." They know when and what. A letter from the conductor also works. A marquee would not.
2. *A before-and-after of teeth whitening uses a warmer lamp in the first photograph. What is wrong?* The lamp did part of the work. Same light, same camera, dates on both, or leave it out.
3. *The sun stands at 30°. How long is the shadow of a two-metre post?* 1 / tan 30° is 1.73, so 3.46 metres.
4. *A path-text sentence has 60 letters. What do you do?* Say it in a heading, and let only the part that belongs to the shape ride along.
5. *Ratios 2 and 1, row height 150, container 600 pixels, no gaps. How tall is the row?* They ask for 300 + 150 = 450. They grow by 600 / 450 = 1.33. The row is 200 high.

## Acceptance criteria for all eleven

- [ ] "After using this, the visitor knows ___" has an answer.
- [ ] The first state is complete before any input, with scripts off, and with motion reduced.
- [ ] Every drag has a button, field or key that does the same.
- [ ] Nothing moves by itself for over five seconds without a visible stop, and nothing runs off screen.
- [ ] The page scrolls normally with a finger on the picture.
- [ ] A sentence states the result, and it matches the picture.
- [ ] No sideways scrolling of the page at 320 pixels.
- [ ] Calculated facts were checked. Invented ones are marked.

## Sources

- [WCAG 2.5.7 Dragging Movements](https://github.com/w3c/wcag/blob/main/guidelines/sc/22/dragging-movements.html), [2.2.2 Pause, Stop, Hide](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html) and [1.4.10 Reflow](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/reflow.html). Standards. Reflow makes an exception for content that needs two dimensions, such as maps.
- MDN on [dialog](https://github.com/mdn/content/blob/main/files/en-us/web/html/reference/elements/dialog/index.md), [textPath](https://github.com/mdn/content/blob/main/files/en-us/web/svg/reference/element/textpath/index.md) and [touch-action](https://github.com/mdn/content/blob/main/files/en-us/web/css/reference/properties/touch-action/index.md). Documentation.
- When to use which opening, the numbers for time and size, and the craft rules are our own judgement from building these pages. We found no trustworthy test that ranks types of openings by results.
