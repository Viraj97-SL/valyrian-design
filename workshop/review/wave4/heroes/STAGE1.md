# Heroes, stage 1

Five first screens, at 1440x900 (saved at 2x or a little under, to stay below 200 KB) and 390x844.
These are look mocks: the pictures are Blender renders and the words are live HTML, but nothing is wired up yet,
except that the paint room is tinted in the browser from a wall mask.

| Id to be | Trade | Task | Light |
| --- | --- | --- | --- |
| `hero-paint-room` | paint shop | pick a card, the wall repaints | morning sun, quiet |
| `hero-ferry-window` | ferry line | pick a sailing, the view changes | grey morning and sunset |
| `hero-cider-flight` | cider maker | choose a glass, read its notes | low warm sun |
| `hero-move-sentence` | removals | finish a sentence, get an estimate | flat ochre, mostly type |
| `hero-joiner-bench` | joiner | pick up a tool, see the service | cool north daylight, quiet |

Brand names are invented. A web search on 27 December 2026 found no company of the same name in the same trade.
Prices, times and tasting notes are samples.

## Dropped
- A loaf cut to the number of people: bread crumb and crust rendered here were unlikely to pass as a photograph.

## Rebuild
`sh src/run.sh RENDERS` then `node src/shoot.mjs RENDERS WORK OUT`.
