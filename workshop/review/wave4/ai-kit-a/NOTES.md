# ai-kit A, stage 1: designed stills

Items 1, 2, 3 and 7. Each at 1440 and 390, sample data. The pages in `mock/` are static: nothing in them works yet.

| Still | Physical idea | What it does that common versions do not |
|---|---|---|
| `sources` | A thread pinned from a claim to its passage | Checks the quoted words are really in the document. Three states: found, quote does not match, not found |
| `run` | A runner with a hairline, slid along a ruled time axis | Says how much longer the failure made the run. Bars can show width by time or by cost |
| `approval` | A brass bar between the proposal and the decision | Shows each old and new value, marks what cannot be undone, states exactly what "always" would cover |
| `memory` | The original words clipped to each note | Shows where each note came from, flags two notes that disagree, shows what is sent with each message |

Parts rendered by `mock/sprites.py`, then `mock/clean.py` (Blender, no outside assets).
