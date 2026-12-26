# Product, shop and editorial templates

Seven finished pages in `assets/`. Each is one HTML file with inline CSS and plain JavaScript, no build step and no dependency. Open it in a browser first, then read the source.

## In short

- Pick by **what the reader has to decide**, not by industry. The aquarium screen suits a bakery or a bus depot. The tent page suits a pram.
- Keep the **method** (what opens the page, what the picture proves, which states exist). Replace the **subject** (picture, words, colours, type).
- A template with new colours still looks like the template. Change at least the picture, the typeface and one structural choice. See "Make it yours" under each page.
- Every page works without JavaScript. The first state is already in the HTML. Keep that when you port it: render on the server, then add behaviour.
- One state object, one `draw()` function. After an action, the headline, picture, list and totals all update from the same data.
- All content is fictional. Replace names, prices, reviews and numbers, and delete any section you have no real content for.
- Fonts load from `../../design-library/fonts/`. Copy the files you use, with their `-OFL.txt` licences, into your project and fix the `url()`.

| File | Idea in one line | Reach for it when | Do not use it when |
|---|---|---|---|
| `app-dashboard.html` | A drawing of the building with the fault lit up, a plain finding and a list to tick | One person must find a problem, understand it and act | People compare hundreds of rows all day |
| `shop-product.html` | The product stands on its own ground, drawn from its real measurements | One considered purchase where size and fit cause doubt | Fast, cheap, repeat purchases |
| `shop-home.html` | A kitchen wall that wears whichever tile you pick | Surfaces, colours, prints: things judged in a room | Goods chosen by specification |
| `editorial-article.html` | An article whose figures can be heard and moved | One long read with something to demonstrate | News, or text with no figures |
| `data-story.html` | Scroll position is the time of day | A process that unfolds in time | A single number, or data without order |
| `docs-site.html` | Every example shows what it produces | Libraries, query languages, config formats | Policy or reference text with no output |
| `event-site.html` | The programme is laid on the venue itself | One day, one place, a dozen or two sessions | Five days and nine parallel tracks |

## What they have in common

**The first screen answers a question.** "What is wrong?" "What is it like to own?" "What would it look like on my wall?" None opens with a slogan and two buttons.

**The picture carries information.** Change the tent size and the drawing gains a hoop. Tick a job and the pipe turns blue. If you replaced the picture with a stock photo and nothing was lost, the picture was decoration.

**Words sit in HTML, not in the drawing.** Labels over an SVG are placed in per cent, so they stay readable on a phone and can be focused. Text inside an SVG shrinks with it.

**States are designed, not assumed.** Look for these in the source before you delete them:

| State | Where to see it |
|---|---|
| In progress | `app-dashboard`: tick "Open the cross-over valve" |
| After the action, and undo | `app-dashboard`: the headline, picture, chart and log all change |
| No signal, which is not zero | `app-dashboard`: the hatched seahorse tank |
| Empty | `app-dashboard` feeding when all are fed, `shop-product` basket, `event-site` your day |
| Sold out | `shop-product`: size four in Gorse. `event-site`: the dumpling workshop |
| No results, with a way out | `shop-home`: orange and plain together. `docs-site`: search for "lunar" |
| Full | `shop-home`: a fifth sample |
| Input error | `docs-site`: misspell a day. `event-site`: a child ticket on its own |
| Conflict | `event-site`: save the first two sessions |

---

## 1. Operations screen: `app-dashboard.html`

**Idea.** The person on duty thinks in places, not in metrics. So the screen opens with the building, cut in half, and one tank is the wrong colour.

**The obvious page avoided.** Dark sidebar, four number cards, gradient chart, status pills on every row.

**Order, and why**

1. *Finding.* Two sentences: what is wrong, and when it becomes serious. A time to act by is more useful than a reading.
2. *Picture.* Shows where, and what is connected to it. Normal tanks have plain labels. Colour is spent once.
3. *To-do list*, beside *evidence.* Each job says what will happen and what it costs. The chart next to it proves the claim and redraws as jobs are ticked.
4. *Tanks, Feeding, Log.* Separate views for comparing, routine work and history. They are sections with `id`s, so links still work without scripts.

**Replace**

| What | Where |
|---|---|
| The place | The SVG in `.scene`. Give every selectable part a `data-tank` group |
| Label positions | `--x` and `--y` on each `.tag`, in per cent of the drawing |
| Readings and limits | The `tanks` object |
| How the future is predicted | `rate()`. It is a two-line model. Use your own, and say on screen that it is an estimate |
| The jobs | The `<li data-step>` items and the matching `jobs` object |
| The sentences | `finding()`. Write one for every combination that can happen, then read them aloud |

**Make it yours.** Draw your place, not a tidier aquarium. A plan from above suits a warehouse, a side view suits a building, a route line suits a railway. If place does not matter, use time or flow as the picture. Move the list above the picture if the user already knows the place by heart.

**Watch for.** A drawing takes a day to do well. With more than about fifteen parts, group them, then open one group at a time. Do not animate normal things.

## 2. Product page: `shop-product.html`

**Idea.** A tent is bought on one doubt: will we fit? The page answers it with the object at true proportion and a floor plan you can fill with people.

**The obvious page avoided.** Square photo on the left, thin title and grey swatches on the right, three icons about shipping.

**Order, and why**

1. *Pitch.* The tent in a landscape, with four views instead of a strip of near-identical photos: morning, rain, night, packed.
2. *Choices along the ground.* Colour, size, price and button in one line under the picture, because the picture responds to them.
3. *Who is sleeping in it?* The real objection, answered with a plan and a plain verdict. It may recommend a different size, which earns trust.
4. *Section through the wall.* How it works, for people who care why it is dear.
5. *Numbers, contents, delivery and returns.* For checking. The chosen size is highlighted in the table.
6. *Reviews*, clearly labelled as samples, then questions.

**Replace.** `SIZES` holds the measurements, and everything reads from it: the drawing, the plan, the price, the peg count. `tent()` is the only function that knows the shape. For a product you cannot draw, use photographs, taken from the same position for each option so nothing jumps. Combinations you cannot supply go in `SOLD_OUT`.

The page starts with colour as a class on `<body>` (`cloth-ember`), which sets `--cloth` and `--on-cloth` as a pair. Add a colour by adding a pair, and check its contrast.

**Make it yours.** Find your buyer's main doubt and replace the floor plan with the answer to it. A pram: does it fit in the boot? A desk: does it fit under the window? Replace the giant sky lettering too. It belongs to a landscape and looks like a costume elsewhere.

**Watch for.** Reviews must be real or absent. The "sample" label is there so that nobody forgets. In a real shop, price and stock come from the server at render time and are checked again at checkout.

## 3. Store front: `shop-home.html`

**Idea.** Nobody can judge a tile from one tile. So the shop is a wall. The kitchen at the top wears the tile you choose, at true scale next to a kettle.

**The obvious page avoided.** Banner, category cards, "new in" carousel.

**Order, and why**

1. *Room.* The promise, demonstrated.
2. *Swatches and cost.* Try another, and see what your own wall would cost. Price early is a kindness.
3. *Filters and wall.* Colour first, because people shop for tiles by colour. Row splits change (4 and 2, 3 and 3, 2 and 2 and 2) so the wall has rhythm.
4. *One tile, four ways to lay it.* The thing a good shop assistant would tell you.
5. *Buying advice, delivery.* Then a fixed box with four slots, since samples are the real first purchase.

**Replace.** Each product is one `<li class="tile">` with `data-colour`, `data-kind`, `data-places` and `data-price`. The script reads the list, so the HTML is the catalogue. Patterns are `<pattern id="t-name">` elements. For photographs, swap `fill="url(#t-…)"` for a repeating background image and keep the shadow and objects as a transparent layer above it.

**Make it yours.** Change the room to where your thing lives: a bed for linen, a hallway for paint, a hand for nail colour. Change what fills the row splits. If you sell objects and not surfaces, the wall is the wrong structure. Take the sample box and the calculator and leave the rest.

**Watch for.** Filtering removes items from the list and does not hide them, because `:nth-child` counts hidden items and the row pattern would break. With more than about sixty products, filter on the server and keep the chosen filters in the address, so a filtered page can be shared.

## 4. Long article: `editorial-article.html`

**Idea.** The subject is sound, so the figures make sound. A bell, far too big for the page, opens it.

**The obvious page avoided.** Cream paper, thin serif, drop cap, centred column with pull quotes.

**Order, and why.** Scene, then the puzzle, then a figure to play with, then the craft, then the people, then the scale of it, then back to the scene. Figures come directly after the paragraph that makes you want them.

**How the layout works.** `article` is one grid with named lines. A child picks its width by class: nothing for text, `.side` for a margin note, `.wide`, or `.full`. Reading width is `--measure`, 36rem, about 70 characters a line at this size. On narrow screens the side column joins the text, and notes fall where they are mentioned.

**Replace.** The words, the opening drawing and all four figures. Keep the pattern: figure, control, one-sentence instruction, caption that says what is exaggerated or invented.

**Make it yours.** The rope on the left is a progress marker made from the subject. Find yours or remove it. A page about rivers does not need a rope in blue. Choose the text face by setting two real paragraphs in it, before choosing the headline face.

**Watch for.** Sound only after a press, and never the only way to get the point. The invented people are declared at the end. If your article is reporting, that note becomes your sources and corrections.

## 5. Data story: `data-story.html`

**Idea.** Scrolling already feels like time passing. Here it is time: the chart is as tall as the morning is long, and the sticky clock reads the minute under it.

**The obvious page avoided.** A pinned chart on one side that swaps five states while cards slide by.

**Order, and why**

1. *Two buses.* The experience everyone has had.
2. *The morning.* Cause, growth, collision, spread, fix, side effect, recovery. The order cannot be shuffled, which is what makes it a story.
3. *Why it is worse for you.* Turns the pattern into waiting time and gives the surprise.
4. *Try it.* Two controls only. Each one is a question the reader already has.
5. *Method and table.* What the model leaves out.

**How it works.** `simulate()` returns every stop of every bus. The chart, the clock, the text numbers (`data-n`) and the table all read from that one run, so they cannot disagree. Line widths survive stretching because of `vector-effect: non-scaling-stroke`. On phones the cards cover the full width and the chart shows in the gaps.

**Replace.** Swap `simulate()` for your data, in this shape: things, places in order, times. Trains, deliveries, patients moving between wards, a parcel's day. Set `--minute` so the shortest event you mention is at least 40px tall. Place each card with `--t`, in minutes from the start.

**Make it yours.** If your data has no time order, do not use this page. Read `../../design-patterns/references/scrollytelling.md` for a pinned graphic. If time suits you but not the yellow, change the ground and the two character colours together, and check that both still stand out from the ground.

**Watch for.** Do not change scroll speed or snap to steps. Say what is measured and what is modelled, near the chart as well as at the end.

## 6. Documentation: `docs-site.html`

**Idea.** The reader wants to know what the code does. So each example has the result beside it, drawn as a year, and the page opens with a working version.

**The obvious page avoided.** Three grey columns, a dark code block, "Get started" and "View on GitHub".

**Order, and why.** Try it, install it, one complete example, then one idea per section from common to rare, then the full reference, then errors. Errors have their own section because people arrive from a search for the message.

**How it works.** Each example is `<div class="ex" data-rule="…" data-name="…">`. From that one sentence the script makes the code in three languages, the comment with the answer, and the picture. The docs cannot show a wrong result, because the result is computed. Search reads the page's own text. Tabs remember the language across the whole page and hold their position when you switch.

**Replace.** The parser and `year()`. Ask what your tool makes: a query makes rows, a colour function makes swatches, a layout setting makes boxes. Draw that at a size where differences are visible.

**Make it yours.** Keep results beside code. Change the opening colour block, the navigation groups and the drawing. When results are large, put them under the code and not beside it.

**Watch for.** One long page suits a small library. Past about twenty sections, split into pages and use a search index built at build time. Code tabs need `role="tablist"` to contain only tabs, so the copy button sits outside it.

## 7. Event: `event-site.html`

**Idea.** The festival is one long table. So the schedule is a table: time runs along it, cooks on the far side, listeners on the near side, a dish at every place.

**The obvious page avoided.** Huge date over a gradient, countdown, grid of round speaker portraits.

**Order, and why**

1. *Name, date, place, price.* The word "Long" is as wide as the screen allows.
2. *The day.* What actually sells an event is what happens at it.
3. *Your day.* Saved sessions in time order, with clashes named.
4. *Tickets.* Chairs fill as you add people, and rules are explained when they matter.
5. *Getting there, questions.* Access and food first, since these decide whether some people can come.

**How it works.** The table is a CSS grid with one column per half hour, so `--c` is the start column and `--n` the length. It scrolls sideways natively and has Earlier and Later buttons for people without a trackpad. On phones the same list turns and runs down the page.

**Replace.** Each `<li>` holds the session, with `data-a` and `data-b` as decimal hours. Dishes are `<g id>` drawings used again in the opening and by the chairs.

**Make it yours.** Ask what your venue is. A conference in one hall has rows. A walking festival has a path. A film night has a reel of evenings. Lay the programme on that shape. If you have no such shape, use an honest table of times and skip the metaphor.

**Watch for.** With three or more things at once, two sides are not enough. Use rows per room and a filter. Take payment on your provider's page. The dialog here only demonstrates the steps.

---

## Test that it no longer looks like the template

1. Put both pages side by side at 25% zoom. If the blocks sit in the same places, change the order or the proportions.
2. Remove all colour. If you can still tell which template it was, the type and picture have not changed enough.
3. Read the headline without the picture. It should be impossible on a competitor's page.
4. Check that no fictional name, price or sentence is left. Search the file for the template's names.
5. Run the checks in the `design-review` skill, then look at 320, 390, 900 and 1440 pixels.

## Porting to Next.js and Tailwind

**Split by behaviour, not by appearance.** Most of each page never changes after load and belongs in server components. Make small client components for the parts that do.

| Template | Client components | Stay on the server |
|---|---|---|
| `app-dashboard` | `Today` with its reducer, `FeedList`, `NoteForm` | Bar, routes, tank table when data is live |
| `shop-product` | `Pitch` (options and picture), `FitPlan`, `BasketDrawer` | Section drawing, numbers, reviews, questions |
| `shop-home` | `RoomPreview`, `Filters`, `SampleBox` | Catalogue query, patterns, advice |
| `editorial-article` | One per figure | Everything else |
| `data-story` | `Clock`, `TryIt` | Chart path, table, text. Run the simulation at build time |
| `docs-site` | `Playground`, `CodeTabs`, `Search` | Pages, examples and their pictures |
| `event-site` | `Programme` save buttons, `MyDay`, `Tickets` | Map, questions, opening |

**State.** Replace the `state` object with `useReducer`. Keep every derived sentence as a pure function of state, as in `finding()`. Do not store the headline.

```tsx
'use client';
import { useReducer } from 'react';

type Step = 'valve' | 'lights' | 'chiller';
type State = Record<Step, 'todo' | 'busy' | 'done'>;
type Action = { step: Step; to: State[Step] };

const reducer = (s: State, a: Action): State => ({ ...s, [a.step]: a.to });
const rate = (s: State) =>
  0.646 - (s.valve === 'done' ? 1.25 : 0) - (s.lights === 'done' ? 0.25 : 0) - (s.chiller === 'done' ? 1.1 : 0);

export function Today({ initial }: { initial: State }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const cooling = rate(state) < 0;            // derived, never stored
  return (
    <section data-cooling={cooling || undefined}>
      <h1>{cooling ? 'Kelp Hall is cooling.' : 'Kelp Hall is warming.'}</h1>
      <button type="button" onClick={() => dispatch({ step: 'valve', to: 'busy' })}>
        Open the cross-over valve
      </button>
    </section>
  );
}
```

**Colours in Tailwind v4.** Put tokens in `@theme`. Names starting `--color-` become utilities such as `bg-page`. A token that changes at run time, such as the tent's cloth, needs `@theme inline` pointing at an ordinary custom property.

```css
@import "tailwindcss";

@theme {
  --color-page: #f1f5f3;
  --color-ink: #16291f;
}
@theme inline {
  --color-cloth: var(--cloth);
  --color-on-cloth: var(--on-cloth);
}
:root, .cloth-ember { --cloth: #e8642c; --on-cloth: #1c1008; }
.cloth-tarn { --cloth: #5aa0b8; --on-cloth: #08181e; }
```

**Keep some plain CSS.** Named grid lines, the row rhythm in `shop-home` and the stretched chart are clearer in a CSS module than as long class strings.

**Fonts.** Use `next/font/local` with the copied files. Declare the weight range, such as `weight: '100 900'`. For Archivo, Anybody and Bricolage Grotesque, also pass the width range through `declarations: [{ prop: 'font-stretch', value: '62% 125%' }]`, or the wide and narrow settings will do nothing.

**Common faults**

- `useId()` for SVG gradient and pattern ids if a drawing can appear twice. Duplicate ids make one copy take the other's fill.
- `window.innerWidth` during render causes a hydration mismatch. Render the static version first, then measure in an effect.
- Views in the dashboard should become real routes, so that Back and shared links work.
- `document.startViewTransition` needs the DOM to change inside its callback. In React, wrap the state update in `flushSync`.

## Porting to Astro

Astro suits the article, data story, docs and event page, because most of the output is HTML that never changes.

- Put the page's `<style>` in the component. Astro scopes it, so rules that must reach markup created by a script need `:global(...)` or `is:global`. This is the most common surprise: `#chart svg` stops matching after the first redraw.
- Move calculations into the frontmatter. They run at build time and the result ships as HTML, which replaces the baked first state in the templates.
- A plain `<script>` in an Astro component is bundled and runs once per page, even if the component is used five times. Select all instances with `querySelectorAll`.
- Pass data from build to browser with a `data-` attribute or a JSON script tag. Do not run the calculation twice.

```astro
---
import { simulate, toPath } from '../lib/buses';
const run = simulate({ delay: 1.5, holdFrom: 110 });
---
<svg class="plot" viewBox="0 0 1000 2100" preserveAspectRatio="none" aria-hidden="true">
  {run.buses.map((bus, i) => <path class={`bus b${i}`} d={toPath(bus)} />)}
</svg>
<p>Red and blue meet at {run.metAt}.</p>
```

- For docs, use content collections: one Markdown file per section, and an `<Example rule="…">` component that computes its picture at build time. The playground is the only part that needs the parser in the browser.
- For the shop pages, stock and price change more often than you build. Fetch them on request, or show the built price and confirm it when the basket opens.

## Before you ship

- [ ] Every fictional name, number and review is gone, or labelled as sample
- [ ] The main task works with the keyboard, and focus goes somewhere sensible after each action
- [ ] The first state is in the HTML, so the page reads with scripts turned off
- [ ] After the main action, headline, picture, list and totals agree
- [ ] Empty, full, error, sold-out and unknown states have been seen on screen, not only written
- [ ] Phone layout does the phone job, and is not only the desktop stacked
- [ ] Font licence files are in the project
