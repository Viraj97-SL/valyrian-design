# Culture and community templates

Six finished pages: an exhibition, a record release, a charity appeal, a course, a personal blog and a wedding invitation. Every one is a single HTML file with its styles and script inside. Nothing loads except the shared fonts in `design-library/fonts/`.

## In short

- These pages ask for **attention, money, time or trust** from people who owe you nothing. So each one gives something first: a knot to tie, a song, a lesson, an honest price.
- Each is built on one idea from its subject, and the idea sets the section order. Keep the method, replace the idea.
- Replace things in this order: the subject and its working part, the words, the section order, then type and colour. Changing only colour and type leaves a template.
- All people, places, prices, dates and names in them are fictional. The facts about knots, khipu, contours and tuning are real. Never publish a sample number.
- Forms check their fields and show every state, but **send nothing**. Search for `TEMPLATE:` to find each place to connect.
- Restyling knobs are the `:root` properties at the top of each file.
- Each page can be read without JavaScript. The working parts then disappear and a plain alternative takes their place.

| File | The visitor must believe | The part they operate |
|---|---|---|
| `museum-exhibition.html` | I will get to touch something there | A rope they tie, a number they knot |
| `music-artist.html` | I like this enough to own it | Five machines that each play a song |
| `charity-campaign.html` | They need this exact thing, and will spend it on that | A bridge with gaps they can fill |
| `course-learning.html` | This teacher can teach me | One complete lesson |
| `personal-blog.html` | This person thinks, and is honest | Reading, and a first-draft switch |
| `wedding-or-celebration.html` | We are wanted there, and I know what to do | A bell that lights a window |

## Finding your own idea

Do this before you open a file.

1. Write down the page anyone would make for this brief. That is the page to avoid.
2. List fifteen things the subject owns: tools, units, documents, places, habits, sounds.
3. Finish the sentence "What if the page behaved like ___?" six times, using the list.
4. Keep the answer that changes the **order or structure**. If it changes only decoration, it is a costume.

Example. For the appeal, the obvious page is a sad photograph, a big red button and a progress bar. The list had boards, screws, a joiner, frost, footprints, a flood and a gate. "What if the page behaved like the bridge?" won. Scrolling became crossing. The progress bar became real gaps. The form went on the far bank, because that is where you arrive.

---

## `museum-exhibition.html`

**Obvious page.** A full-screen photograph, a thin title, a grid of object cards, "Plan your visit".

**Idea.** The exhibition is about knots, so one rope hangs down the page. It ties itself into a different knot in each room, passes behind the table in the middle, and ends in a fray.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Poster | Name, picture, dates, booking | Works alone. Many visitors need nothing else |
| Tie | Let people make a knot with a slider | Shows the promise "nothing you cannot touch" at once |
| Hold | A choice between two knots, then three objects | A small test makes people look closely |
| Read | Knotted cords that record numbers | The surprise. It widens a homely subject |
| Let go | One funny, human object | A soft landing after three demanding rooms |
| Programme | Events, with a filter | For people who are already convinced |
| Tickets, then visit | Day, time, people, then prices and access | Decide first, practical details after |

### What to replace

- `KNOTS` holds the rope's path as plain points. `rope()` finds the crossings and lays the "over" pieces on top. By default it goes over, under, over. Give a `seq` such as `OUOOUO` for knots that do not alternate.
- The large ring and the still knots are drawn ahead of time into the HTML. They were made with the same function.
- `WHO` holds ticket types. The places left are invented from the date inside `times()`.
- Opening days, closing day and the date limits on `#day`.

### Make it yours

- Rope suits knots. A show about glass, maps or shoes needs its own continuous thing, or none. Ask: what does a visitor follow through these rooms?
- Let each room have its own wall colour, as real galleries do. That is a better source of variety than new layouts.
- Keep access information in full sentences with measurements. Do not turn it into icons.

---

## `music-artist.html`

**Obvious page.** A dark photograph of the artist, a square cover, streaming logos, tour dates.

**Idea.** The songs were written beside washing machines, so the track list is a row of machines. Each has its own load of laundry. Press one and its drum turns at the speed of the song.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| The launderette | Hear a song within one press | Sound is the product. Nothing should come before it |
| Words | Lyrics and one line of story per song | Read while listening. The panel follows the player |
| Formats | Choose, see it, add it | Comes after listening, not before |
| Story | Why the record exists | For people who now care |
| Dates | Where to go, including a sold-out state | Practical, so easy to find from the menu |
| Letter | One email field with a clear limit | The smallest promise, last |

The player stays at the bottom of the window until the page ends. It is the only fixed thing on the page.

### What to replace

- The music. `SONGS` is a small synthesiser score: speed, key, chords, tune and drum patterns. For real recordings, use one `<audio>` element. Point `set()`, `go()` and `#seek` at it, and remove the synth. The interface does not change.
- Never start sound without a press. Browsers block it, and people dislike it more than browsers do.
- The laundry in each window. Draw what the song is about: track two has the red sock.
- The cover reuses the drawing from machine four through `<use>`, so sleeve and page always match.

### Make it yours

- Replace the machines with whatever the songs share: rooms, letters, weather, a street. They should be countable, and different from each other.
- If nothing is shared, use a plain numbered list and one strong cover. Do not force it.
- Works for a podcast or an audio book too. Then the words section carries transcripts.

---

## `charity-campaign.html`

**Obvious page.** A sad face, "Every second counts", a thermometer, a monthly gift already selected.

**Idea.** You see the bridge from above and walk across it by scrolling. A person walks with you and stops at the first missing board. Press a gap and a board goes in. They can go one step further.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Near bank | What happened, how much one part costs | One fact, one price, no pressure |
| River, left side | The way round, the cost split, how to choose, what is not being claimed | Read while crossing. The limits are stated before the request |
| River, right side | Boards given, boards missing | The state of the appeal is the picture, not a bar |
| Far bank | Three-step gift | You arrive having already chosen |
| Plain answers | Too little, too much, who watches the money | Doubts are answered beside the form, not in a footer |
| Hands, not money | Three other ways to help | Respects people who cannot pay |

### Rules this page follows, and yours should

- **No invented numbers.** The counts in the first paragraph are counted from the boards in the HTML. Every other figure is a price you should be able to show an invoice for.
- No countdown, no false deadline, no box ticked in advance, no guilt in the "no" option.
- Say what happens if the target is missed or passed. Get a trustee to agree the wording. It is a promise.
- Card details are never typed into this page. Step three should hand over to a payment provider.
- Legal rules on fundraising, tax relief and data differ by country. Ask someone who knows yours.

### What to replace

- The boards are list items: `old` survived, `new` was given, `gap` is open. Names need the giver's consent.
- `PRICE` in the script, and the cost table. They must agree.
- The offline message is real. Turn off the network and press the last button to see it.

### Make it yours

- The idea needs a job that splits into **equal, visible parts**: roof slates, seats, trees, pages to translate. If your cost does not split, do not pretend. Use the plain answers and the cost table, and leave the picture out.
- Look for the viewpoint. This is a view from above because that is where the gaps show.

---

## `course-learning.html`

**Obvious page.** "Master X in 30 days", a teacher with folded arms, a list of modules, three reviews.

**Idea.** The course teaches map reading and an orienteering race is called a course. So the syllabus is one: eight numbered circles joined by a purple line on a real contour map. The colours are the standard ones of that sport. Lesson three is in the page, complete.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Map sheet | What you will be able to do, and the whole course at a glance | The picture is the contents list |
| The free lesson | Prove that the teaching works | Before price, before biography |
| Eight controls | What each lesson covers, and how long it takes | People compare after they have tried |
| Teacher and kit | Who, what you need, what you do not | Removes the last doubts |
| Join | One price, refund, walk dates | One decision |

### How the lesson is built

Each part has one idea, one action and feedback that explains. Wrong answers say what is true at the place you chose, not only "no". The side view, the map, the walk shapes and the answers all come from one `height()` function, so they cannot disagree.

1. **Do** something with no wrong answer: raise the water.
2. **Notice** one thing: lines close together mean steep.
3. **Turn it round**: read a walk from the lines.
4. **Use it** in a new case: find the saddle.

That order works for most practical subjects. Finished parts are remembered on the device.

### What to replace

- `PART` holds the four parts. Each has a question, a reason, a `start()` and answers with feedback.
- The lesson contours were traced from `height()` ahead of time. If you change the hill, trace them again.
- The hours, price, walk dates and refund terms. The refund is a promise.

### Make it yours

- Find the document your subject already uses: a score, a recipe card, a chess sheet, a pattern, a lab book. Let the syllabus take that form.
- Give away the best lesson, not the first one.

---

## `personal-blog.html`

**Obvious page.** A name, a one-line biography, white cards with grey dates.

**Idea.** The writer changes their mind in public. Old words stay, crossed out in red pencil, and new ones are written beside them. Titles, margins and even the missing-page message follow this one habit.

### Views, in order

| Address | Shows |
|---|---|
| `#index` | The newest title very large, then every post, then subjects |
| `#tag-people` | One subject |
| `#never-in-tune` | An article, with later notes in the margin and links to its neighbours |
| `#about` | Who, and why the corrections are there |
| anything else | A missing-page view |

Everything is one HTML document. Every address is the `id` of something in it, so the links work without JavaScript as jumps down a long page. With JavaScript, one view shows at a time, the title changes, focus moves to the new heading, and Back returns to the place you left.

### What to replace

- The posts. Each is an `<article class="view post">` with an `id`, plus a list item in the index. Use your build tool to make both from one source file.
- Corrections use `<del>` and `<ins>`, so a feed reader keeps the meaning. Notes are `<aside>` elements after the paragraph they argue with. Below 1050 px they move under it.
- The sound figure belongs to one article. Remove it with its script block.
- For more than about twenty posts, or if search engines matter, make real pages. Keep the design and drop the router.

### Make it yours

- Red pencil is this writer's habit. What is yours? Footnotes, dates, drafts, sketches, a reading list, letters from readers? Pick one, and use it in every view.
- Do not fake corrections. If you never revise, choose something else.
- Set the reading size and line length first. Everything else on a writing site comes second.

---

## `wedding-or-celebration.html`

**Obvious page.** Watercolour flowers, joined initials, a script typeface, a countdown.

**Idea.** The couple met as neighbours, one floor apart. The page is their building. You start on the roof at dusk and go down floor by floor. The guest list is a wall of windows, and a reply turns a light on.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Roof | Names, date, place, reply | The invitation itself. Complete in one screen |
| Five and four | The same story from both sides, and the notes they sent | The warm part, while attention is fresh |
| Three | The day, by time | What people come back to check |
| Two | Travel, beds, clothes, presents, children | One window for each question guests ask |
| One | Who is home | Shows what a reply does, just before asking for one |
| Ground | The bell | The only task. Declining is as easy and as kind as accepting |

### What to replace

- Names, times and answers. Write the useful things as you would say them on the telephone.
- `NOTES` comes from the list in the HTML. Six short real messages are better than one long story.
- The guest windows show names. **Ask people first**, or show lights without names. Keep the page off search engines with a `noindex` tag, or behind a password.
- The calendar file is written in the browser by `#cal`. Change the date, times and place there too.

### Make it yours

- Start from a **place or an object** both people share: a boat, a bus route, a kitchen, a match programme. Let its parts hold the sections.
- For a birthday, a memorial or a retirement, keep the order: who and when, why, the plan, the questions, the reply.
- Test it on the oldest phone in the family. Text size and the reply button matter more than the drawing.

---

## Before you publish

- [ ] A stranger cannot tell which template you began with
- [ ] No sample name, price, date or number is left
- [ ] Every `TEMPLATE:` comment is dealt with, and a real test entry has arrived
- [ ] Failure is handled: no network, a full event, a declined payment
- [ ] The page still makes sense with JavaScript off, with reduced motion, and at 320 px
- [ ] People named or pictured have agreed
- [ ] Sound starts only when asked, and can be stopped

## Where the subject facts come from

These are general knowledge, written in our own words. Check them again if your page depends on them.

- Khipu number knots: the place system was described by L. Leland Locke in the early twentieth century. See [Quipu](https://en.wikipedia.org/wiki/Quipu) for a starting point.
- Map colours and course symbols: the [International Orienteering Federation](https://orienteering.sport/) publishes the current specifications. The map here is only in their spirit.
- Twelve fifths and seven octaves: [Pythagorean comma](https://en.wikipedia.org/wiki/Pythagorean_comma).

The links are for further reading. They were not opened while writing this guide.
