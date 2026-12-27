# Put your own project in the case study

For an engineer showing work to employers. Copy `assets/decks/case-study/`, keep the order, replace the words and pictures slide by slide, then run `scripts/build.mjs`.

Gather first: one real example that runs through the whole system, one honest measurement with a baseline, three mistakes, and a plain list of what was and was not your work. Do not use an employer's or client's data, names or screenshots without permission.

| Slide | What to put there | Where in `deck.html` | If you have no such thing |
|---|---|---|---|
| 1 | The promise in under eight words. One line on what it does. | `h1` and the `lead`; picture `img:hero` | Use the `l-title` layout |
| 2 | The size of the problem and what people did before. | `h2` and `lead`; `img:spread` | `l-statement` |
| 3 | Three requirements you could test, written before you chose tools. | the three `li` | Keep two. Do not invent a third |
| 4 | One real input, followed through your system. Same words at every step. | the `thread` rows: the `mark` holds your example | A request, a row or a file works as well as a sentence |
| 5 | The one decision everything else follows from, and what it cost. | `record` block and the `small` line; a screenshot of your own | `l-compare`: the option you took and the one you left |
| 6 | Your result against a baseline, including where you lost. | the inline SVG: change labels and positions, or use `bars` | Say what you checked by hand, and how many |
| 7 | What you changed because of slide 6, before and after. | the two `compare` cards | Cut the slide |
| 8 | One number a non-engineer feels: seconds, pounds, steps. | `figure` and `lead` | Cut it. A weak number is worse than none |
| 9 | Three things you got wrong and what you do now. | the three `li` | There are always three |
| 10 | A picture of the thing working. No words. | `img:desk` | A clean screenshot, large |
| 11 | What you built, and what you did not. Be exact. | the two cards | For a solo project, name the libraries and models |
| 12 | What you want: a conversation about a role, a review, a referral. Your address and a link to the code. | `h2`, `lead`, the two links | Never leave it out |

## Pictures

Put WebP files in `img/` and point to them with `src="img:name"`. Write `alt` text that says what is shown. For a screenshot use the `l-framed` layout so nothing is cropped. Keep private data out of screenshots. If you have no picture, design-studio can render one; say it is an illustration.

## The figures

Give the number of examples, how they were chosen, and what the baseline was. If the test set was used while tuning, say so or hold back a new one. An interviewer will ask.

## Notes

Rewrite every `<aside class="notes">`. One or two sentences each: what to say that the slide does not.
