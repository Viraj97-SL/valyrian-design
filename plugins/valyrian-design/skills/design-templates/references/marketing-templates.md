# Marketing templates

Six finished pages: two portfolios, a developer product, an AI product, a studio and a small hotel. Every one is a single HTML file with its styles and script inside. Nothing loads from the network except the shared fonts in `design-library/fonts/`.

## In short

- Choose by **what the visitor must believe by the end**, not by the look. The table below lists it.
- Each page is built on one idea, and the idea decides the layout. If you keep the layout but remove the idea, you have a strange-looking generic page.
- Start by replacing the idea's **subject** (the search, the prints, the tide). Then the words. Then the palette and type. In that order.
- Everything named in them is fictional. Replace all names, prices, figures and results, or remove them. Never publish a sample number.
- Forms check their fields and show every state, but **send nothing**. Search each file for `TEMPLATE:` to find where to connect them.
- Restyling knobs are the `:root` properties at the top of each file.
- Port one interactive part at a time. Most of each page is plain HTML and stays plain in any framework.

| File | Mode | The visitor must believe | The part they operate |
|---|---|---|---|
| `portfolio-engineer.html` | Marketing | This person understands their field well enough to explain it | A working nearest-neighbour search |
| `portfolio-creative.html` | Marketing | I want that on my wall | Prints that come apart into their inks |
| `saas-landing.html` | Marketing | I have this problem, and it is fixed | A cron editor that spreads jobs out |
| `ai-product.html` | Marketing | It will tell me when it is wrong | A certainty threshold and a checking desk |
| `agency-studio.html` | Marketing | They think harder about this than we do | A corridor you walk along |
| `luxury-hotel.html` | Luxury | This place is real, and I know how to get there | The tide |

## How to read these pages

A template usually fails in the same way. Someone keeps the shape, swaps the words, and the shape no longer has a reason. A row of three cards survives any swap because it never meant anything. These pages will not, which is both their value and their risk.

So each entry below starts with two things: the **obvious page** we avoided, and the **idea** we used. Before you adapt one, try the same two steps for your own subject:

1. Write down the page anyone would make for this brief. Name its hero, palette, type and section order.
2. List fifteen things the subject owns: tools, units, documents, places, habits, arguments.
3. Finish the sentence "What if the page behaved like ___?" six times with items from the list.
4. Keep the one that changes the **order or structure** of the page. An idea that only changes the decoration is a costume.

Worked example. For the hotel, the obvious page is a full-screen photograph, a thin serif, and "Escape the everyday". The list included tides, a causeway, marker posts, a boathouse bell, wet sand, roof lichen and crossing times. "What if the page behaved like the tide?" won, because it gives the opening something to do, turns "Getting here" into a timetable, and changes what the enquiry form has to ask.

---

## `portfolio-engineer.html`

**Obvious page.** Dark background, monospace, "Hi, I'm X", a grid of skill logos, three project cards.

**Idea.** Let the visitor operate the thing this person knows. 620 documents are placed so that similar ones are close. Ask a question and a real graph search walks across them, reads about 25, and sometimes gets it wrong in front of you.

**Why it works.** A skill badge is a claim. A demo is evidence. And because the search can visibly fail, the engineer earns the right to explain the trade-off, which is what a client is paying for.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Headline, field, control bar | Make one surprising claim and let people test it | The claim ("mostly skipping") is only odd until you press |
| It asks for directions | Explain what just happened, with a chart measured live in the browser | Curiosity is highest straight after the demo |
| Three jobs | One long case with a before and after, two short ones | Unequal sizes, because the work is unequal |
| Two things I got wrong | Honesty that a competitor would not copy | After proof, so it reads as confidence |
| Notes | Depth for the reader who wants more | Skippable |
| Contact | One question: what can't people find? | The yellow returns, so the end feels linked to the start |

### What to replace

- The demo. Pick one mechanism you can explain in a paragraph and that a visitor can break. Ideas: a cache with a hit rate, a rate limiter, a tokenizer, a scheduler, a consensus vote with a node you can switch off.
- Its result sentence. `report()` states the outcome in words, because a canvas says nothing to a screen reader. Keep that pattern whatever you draw.
- Case studies. Keep the three questions: what was wrong, what I did, what I would do differently.

### Making it yours

- **Change where the demo sits.** Its full-width field suits something spatial. A sequence such as a request passing through a queue wants a tall narrow column beside the text.
- **Take the colour from the domain.** Yellow is here because dots read clearly on it. A thermal engineer has a heat scale. A networking engineer has cable colours.
- **If your demo needs less than a screen, let it be small.** Do not inflate a slider to hero size.

---

## `portfolio-creative.html`

**Obvious page.** White, tiny grey text, a grid of equal thumbnails, a hover zoom.

**Idea.** This printmaker only ever uses three inks, so every picture can be taken apart. A slider pulls the hero into three separate sheets. Each print has a switch for each ink.

**A second rule.** Print sizes on the page follow their real sizes. `--cm` turns a centimetre into pixels, so the moth really does look small beside the lido. That one variable replaces the grid.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Hero print and slider | Show the best work and the method at once | A portfolio should open with work, not with a biography |
| The wall | Four more works at true relative size | Uneven sizes make the eye move |
| One drawing, printed three times | Teach the process in three pictures | After seeing the results, people want to know how |
| What is left | A plain price table with stock | A buyer should not have to write to learn the price |
| About and commissions | Two paragraphs with starting prices | Short, since the work has spoken |
| Ask | One form that serves a purchase and a commission | The fields and the total change with the choice |

### What to replace

- **The artwork.** Each print is a set of `svg.plate` layers that multiply together. For your own prints, export each ink as its own transparent PNG or WebP and stack them in the same `.print` box. Keep `mix-blend-mode: multiply` and a white background.
- **If you are a photographer or designer,** separations mean nothing. Find what *your* work is built from: contact sheet to final frame, sketch to layout, flat light to finished light. Give the slider that job, or drop it.
- Sizes. Write them in real centimetres, as `calc(40*var(--cm))`.
- Alternative text for each print, on the element with `role="img"`. Describe what is in the picture.

### Making it yours

- Rehang the wall. Move each piece by hand until it feels right, then check phone and 900 pixels.
- Let your work choose the text colour. Here it is the colour of coral printed over blue.
- Swap Anybody for something quieter if your work is delicate. Loud type needs loud pictures.

---

## `saas-landing.html`

**Obvious page.** Centred headline, two buttons, a tilted screenshot, grey logos, three feature cards, three price cards.

**Idea.** The product deals with the time of day, so the page is one day. It opens at 00:00 and closes at 23:58. Each section sits at the hour when that part matters, on the colour of the sky at that hour.

**The product is on the page.** The rows are a working cron editor. Type a bad line and it explains the mistake. Press "Spread them out" and it finds quieter times, changes the lines and lets you undo.

### Sections, in order

| Time | Job |
|---|---|
| 00:00 | Show the problem and fix it, using the real product |
| 02:13 | Explain the cost: the same work, slower, and someone woken up |
| 07:30 | What a user receives on an ordinary day |
| 10:05 | How it stops the problem coming back, inside a code review |
| 12:30 | Set-up, and what it can and cannot see |
| 17:45 | Price, with a slider that gives the real figure |
| 23:58 | Objections, then sign-up |

The times are not decoration. If you removed them, the order would still be the order of the day.

### What to replace

- **The demo**, with the smallest honest version of your product. Use sample data, label it, and let people change it. If a visitor cannot break it, it is a video.
- **The states.** Keep all five: problem, fixed, invalid input, undo and "nothing to do". Most product demos on landing pages only have the first two.
- The figures in the 02:13 chart were simulated from the sample jobs. Recalculate yours. Do not keep these bars.
- The price rule lives in the `cost` function. Keep it in one place and use the same rule on your billing page.

### Making it yours

- **Only keep the clock if time matters to your product.** Otherwise find your product's own axis: the life of an invoice, the length of a pipeline, the floors of a building. The sections then take their order from that.
- If you keep a time structure, change what the times are. A payroll product runs over a month.
- The sky palette belongs to the day idea. Without the day, choose two colours, not seven.

---

## `ai-product.html`

**Obvious page.** Purple gradient, sparkles, a chat box, "Ask anything", a row of logos.

**Idea.** Put the doubt in the design. Heard names birds in recordings and says when it is guessing. **Weight means certainty** everywhere: heavy type is sure, light type is not. Solid boxes are named, dashed boxes need a person.

**Why it works.** People expect an AI page to overclaim. Showing the errors, and a control that trades errors for work, answers the first question a careful buyer has.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Recording and threshold | Let people set the trade-off and see what goes wrong | Move it down to 50% and it mistakes a gate for a bird |
| What we would trust it with | Four abilities, ranked from sure to impossible | Limits first, before anyone has to find them |
| Three calls need your ear | Do the human half of the job, and watch the report fill | Shows the person is part of the system |
| Eight hours, one morning | The whole workflow to scale | Column widths follow the hours |
| Questions | Evidence, privacy, training data, versions | What a cautious organisation asks |
| Price and trial | One price, one upload | Asks for the visitor's own data, the only test that counts |

### What to replace

- `CALLS` and `SING`. One list makes the picture, the sound and the boxes. Any product that marks up a stream can use the same shape: calls, contracts, scans, logs.
- Confidence figures. Use measured ones. If your model's scores are not calibrated (80% does not mean right four times in five), do not print percentages. Use words such as "sure", "likely" and "check this".
- The wrong answers. **Keep some.** Use real mistakes from your own tests.

### Making it yours

- Certainty can be shown in other ways: position from left to right, sharp to blurred, ink to pencil. Pick one and use it everywhere, and always repeat it in words.
- The green and the slab type come from field guides. A contract tool would take its cues from red pens and margins.
- Sound starts only when someone presses a button. Keep it that way.

---

## `agency-studio.html`

**Obvious page.** A giant black headline, a cursor that follows you, a two-column grid of case studies.

**Idea.** The studio designs wayfinding, so the site has floor lines. Four coloured lines leave the entrance, run down the side of the page, and each turns off at its own section. The arrows in the top bar point to where the sections really are: down, up, or here.

**Why it works.** The visitor uses the studio's product to read its website. Nothing needs to be claimed.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Entrance | A sign listing everything, farthest first | As on a road sign, and it stops the lines from crossing |
| Work | Four jobs, each with a different layout | A plan, a number, four pictures and a table: the material picks the shape |
| Walk-up test | Prove the method with a corridor in true perspective | Turns a rule into something you feel |
| People | Five jobs described by what each person does | No portraits needed |
| Start | The last line runs into the form | "You found it" is true |

### How the lines work

One gradient holds all four stripes. Each section shows its first `--pass` stripes, so the outer lines continue and the inner ones have already gone. The turn is a box with two borders and one round corner. There is no script. To add a section, add a colour, add its stripe to both gradients, and count `--pass` down from the top.

### What to replace

- The four destinations. More than five lines becomes a barcode.
- Case drawings. Draw the thing you delivered, or use photographs you own.
- The rule of thumb for letter height belongs to the fictional studio. Test real signs on site, and check the accessibility standard for your country.

### Making it yours

- **If you do not design signs, do not keep the lines.** Ask what your clients receive from you, and let the site be one. A sound studio could have a page you can mute part by part. A packaging studio could have a page that unfolds.
- Keep the habit of giving each case a different layout. It is the quickest way to stop a portfolio looking like a list.

---

## `luxury-hotel.html`

**Obvious page.** A dark photograph, a thin serif, "Discover", "Indulge", and no price.

**Idea.** The sea closes the only road twice a day. The visitor slides through the day, the water rises over the causeway, and the page says when they could cross. That fact returns in the timetable and again in the form, which offers crossing times for the chosen day.

**Why it works.** Luxury comes from specific facts, few elements and exact detail. This page has one typeface, one button colour and one accent. The gold marks the open road and nothing else.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| The scene and the tide | Show the place and its one odd rule | It answers "why here?" without an adjective |
| Sea out, sea in | Two moods in two columns, one lower than the other | Tells people if they would enjoy it |
| Four windows | Rooms told apart by their view | The rooms cost the same, so price cannot be the choice |
| Supper | A sample menu that names where things came from | Proof by detail |
| Getting here | Directions, step-free access and a week of times | The most practical question for an island |
| What it costs | All prices and the cancellation terms | Emptiness that hides the price reads as a trick |
| Write to us | The enquiry form | The last step, with an estimate that updates |

### What to replace

- **The tide model is invented.** Real crossing times are a safety matter. Use an official tide table or your harbour authority, and never publish `sea()`.
- The scene. Real photographs are better if you have them: one position, several states of tide. The slider can fade between them using the same `--h` value.
- Room windows: photographs taken from inside each room, all framed the same way.
- The timer in the form's submit handler, which stands in for your request. Keep the sending state, and add a visible message for failure.

### Making it yours

- Find **your** odd true fact: a kiln that runs one week in four, a ferry that takes nine people, a chef who closes when the boat is out. Build the opening control and the form around it.
- If you have no such fact, do not fake one. Use the calm layout, lead with your best photograph and keep the prices visible.
- Take the accent from a material you can point to on the property.

---

## Moving a template to Next.js and Tailwind

These notes assume the App Router and Tailwind 4. Check the current documentation for your versions.

### 1. Fonts

Copy the font files and their `-OFL.txt` licences into your project. `next/font/local` hosts the file and adjusts the fallback, so text does not jump.

```tsx
// app/fonts.ts
import localFont from 'next/font/local';
export const archivo = localFont({
  src: './fonts/archivo.woff2',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
  variable: '--font-archivo',
});
```

Without the `font-stretch` declaration, width settings such as `112%` do nothing. It matters for Archivo, Anybody, Bricolage Grotesque and Instrument Sans.

### 2. Tokens

Put the `:root` values in `@theme`, using Tailwind's prefixes. Name them by role.

```css
/* app/globals.css */
@import "tailwindcss";
@theme inline {
  --font-display: var(--font-archivo), "Helvetica Neue", Arial, sans-serif;
}
@theme {
  --color-lino: #dde3de;
  --color-ink: #121614;
  --text-title: clamp(1.75rem, 3.2vw, 3.25rem);
}
```

You now have `bg-lino`, `text-ink`, `text-title` and `font-display`. Set `archivo.variable` as a class on `<html>`.

### 3. What to leave as CSS

Do not translate everything into utilities. Keep the layouts that carry the idea in a CSS module: the floor lines, the `--cm` wall, the tide opacities, the certainty weights. They depend on `calc()` with several variables, and a comment beside them is worth more than forty class names.

### 4. Server and client

Keep the page a server component. Only the operated part needs `'use client'`.

| Template | Client components |
|---|---|
| Engineer | `SearchField` with its chart, `ContactForm` |
| Creative | `InkPrint`, `AskForm` |
| SaaS | `CronDemo`, `PriceSlider`, `CopyCommand`, `SignUp` |
| AI | `Recording`, `CheckingDesk`, `SendRecording` |
| Studio | `WalkTest`, `TruthfulArrows`, `StartForm` |
| Hotel | `Tide`, `Crossings`, `Enquiry` |

Two traps:

- **Values that change every frame.** Do not put them in React state. Write to a CSS variable or an attribute through a ref, as the originals do.
- **Dates and random numbers.** The hotel's timetable depends on today and on the visitor's time zone. If the server and browser disagree, React reports a hydration error. Pass the date from the server with a fixed zone, or fill the table after mounting.

```tsx
'use client';
import { useEffect, useRef } from 'react';
export function Tide({ children }: { children: React.ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const set = (h: number) => scene.current?.style.setProperty('--h', String(h));
  useEffect(() => { set(-0.55); }, []);
  return (
    <>
      <div ref={scene} className="scene">{children}</div>
      <label>Height of the sea
        <input type="range" min={-1} max={1} step={0.01} defaultValue={-0.55}
          onChange={(e) => set(Number(e.target.value))} />
      </label>
    </>
  );
}
```

The drawing arrives as `children`, so its SVG stays in the server output and adds nothing to your script bundle.

### 5. Forms

Replace the demonstration submit with a server action or a route handler. Validate again on the server. Keep three habits from the templates: errors sit beside their field, focus moves to the first error, and what was typed is never lost.

The templates check fields on submit and then while typing. They do not check on blur. An error that appears or disappears on blur can move the button while someone is clicking it, and the click is lost.

## Moving a template to Astro

Astro suits these pages well, since most of each page needs no script.

1. Make a layout with the `<head>`, tokens and fonts. Import the CSS there or use `<style is:global>` for the tokens.
2. Turn each section into a `.astro` file. Move its rules into a `<style>` block, which Astro scopes to that file. Rules shared by several sections go in the global file.
3. Move each interactive part's code into a `<script>` in its own component. Astro bundles it as a module. You do not need React for any of these.
4. Elements created by a script do not receive the scoped attribute. Style them with `:global(...)`. This affects the search results text, the cron bars, the call boxes and the answer buttons.
5. Keep the small line that adds the `js` class as `<script is:inline>` in the head. It must run before the first paint, or script-only controls flash.
6. Data that is known at build time, such as the cron bars or the drawn calls, belongs in the frontmatter. Generate the HTML there. That gives you the version that works without scripts for free.
7. Forms need an endpoint. Use an Astro action with on-demand rendering, or a form service on a static site.

```astro
---
// src/components/Bars.astro
const { jobs } = Astro.props; // [{ name, start, length }] in minutes
---
<ul>
  {jobs.map((j) => (
    <li>{j.name}<b style={`left:${j.start / 14.4}%;width:${j.length / 14.4}%`}></b></li>
  ))}
</ul>
```

## Before you publish

- [ ] No sample name, price, figure, date or result remains. Search for the fictional brand name.
- [ ] The footer line that says "fictional" is gone, and so is the reason for it.
- [ ] Every link goes somewhere. The note titles in the engineer template point at their own section.
- [ ] The form reaches a person. You have tested a success and a failure.
- [ ] The interactive part works with a keyboard, on a phone and with reduced motion.
- [ ] With scripts off, the page still says what it is, what it costs and how to reach you.
- [ ] Put a competitor's name at the top. If the page still makes sense, the idea is still ours and not yet yours.
- [ ] Run the `design-review` skill and look at the screenshots yourself.
