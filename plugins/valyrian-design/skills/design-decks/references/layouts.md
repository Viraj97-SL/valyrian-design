# The twenty layouts

All twenty are in `assets/finished/layouts.html`, built from `assets/layouts/deck.html`. Copy the section you want into your deck. Each works at 16:9 and 4:3. A deck's `theme.css` sets the colours and faces.

| # | Classes | Use it for |
|---|---|---|
| 1 | `l-cover` | A picture that fills the slide, words on its quiet side. Add `top` to start at the top |
| 2 | `l-title` | A title with no picture |
| 3 | `l-section` | The break between two parts |
| 4 | `l-statement` | One claim, large |
| 5 | `l-number` | One number, its unit and what it is compared with |
| 6 | `l-picture` | A picture and nothing else. `img.whole` shows all of a cut-out |
| 7 | `l-split` | Words and a picture side by side. Add `flip` to swap them |
| 8 | `l-framed` | A photograph or screenshot that must not be cropped |
| 9 | `l-list` | Up to three numbered lines |
| 10 | `l-thread` | One example followed through several steps |
| 11 | `l-compare` | Two answers to one question. The second is outlined |
| 12 | `l-table` | A few measures side by side |
| 13 | `l-chart` | The finding above, the chart below |
| 14 | `l-chartside` | The finding beside a squarer chart |
| 15 | `l-bars` | A few values as large bars |
| 16 | `l-timeline` | What happens when |
| 17 | `l-excerpt` | A line quoted from a document |
| 18 | `l-grid` | Several pictures of one kind, or the parts of one thing |
| 19 | `l-caption` | A picture with a solid panel of words |
| 20 | `l-ask` | What you want from the room |

Sizes you can set on a slide: `--text-w` (cover), `--pic` (split), `--cols` (framed), `--panel` (caption), `--pos` (which part of a picture stays). Add `43` to the name, as in `--pic43`, for the 4:3 value.
