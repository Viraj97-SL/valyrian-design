# Making a deck

These are working rules for this skill, not research findings.

## Before any slide

1. Write the one sentence the room should leave with.
2. Write what you want from them: a yes, money, an hour, a date. That is your last slide. Write it first.
3. Write twelve headlines in order. Read only the headlines aloud. They should tell the whole story.

## One idea a slide

- The headline is the finding, not the topic. "Doors stood open 82 minutes a day, then 30", not "Door data".
- If a slide needs "and", it is two slides.
- Keep under 45 words. The speaker notes hold the rest.
- Give the room a rest: one slide that is only a picture, one that is only a number.

## Readable from the back

- On the 1600 by 900 stage nothing is smaller than 24 px. Only the source line may be smaller, and never under 18 px.
- Text contrast 4.5:1, or 3:1 for large text. Over a picture, give the words a quiet side or a solid panel. Never fade the picture.
- No italic in chart labels.
- `scripts/check.mjs` measures all of this. It cannot tell you whether the slide is any good.

## How to show a chart

1. Say the finding in the headline, with its number.
2. Show only what proves it. Remove the legend if you can label the marks.
3. Say how to read one mark, out loud or in one line.
4. Name the source and say when figures are modelled or invented.
5. A table of three rows often beats a chart of three bars.

The data report draws its charts with design-charts. `scripts/charts.mjs` renders each at a small width and saves it as SVG, so the slide scales the labels up with the marks. Change the data in `assets/decks/data-report/charts/`, then run `charts.mjs` and `build.mjs`.

## Say what went wrong

One slide, three items, one line each. Put it before the ending.

## How to end

The last slide asks for something: who, what and by when. It never says "Thank you" or "Questions?". It stays on screen during the questions, so it should be worth looking at.

## Showing it

| Key | Does |
|---|---|
| Right, Space, Page Down | Next slide |
| Left, Shift and Space, Page Up | Back |
| Home, End | First, last |
| P | Presenter view: this slide, the next, notes, clock and timer |
| Escape | Close presenter view |

Swipe or tap on a touch screen. Tapping the left third goes back.

With one screen, presenter view is for rehearsal. With two, press P, choose "Second screen", drag the new window to the projector and make it full screen. The two windows stay on the same slide. If the browser blocks the window, allow pop-ups for the file.

`?ratio=4:3` forces the 4:3 layout. A narrow window chooses it by itself. A phone held upright shows each slide with its words underneath.

## PDF

```sh
node scripts/pdf.mjs assets/finished/pitch.html pitch.pdf         # add --4x3 for a 4:3 projector
```

One page a slide, fonts inside, links live. Printing from the browser works too: choose "background graphics" and no margins. Speaker notes are not printed.

## Before you present

- Run `node scripts/check.mjs` on the built file and fix what it lists.
- Look at every slide with your own eyes, at 16:9 and 4:3.
- Stand at the back of the real room if you can.
- Replace every sample name, figure and address.
