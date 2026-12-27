# Charts for judging a model

Plain English, for someone doing this for the first time. Each chart below is a folder in `assets/`.

## Start with the question

| You want to know | Chart | Folder |
|---|---|---|
| Is my new training run better than the old one? | Loss curves with a band over seeds | `assets/training-loss/` |
| Did a new prompt or model break anything? | Dumbbell, task by task, with intervals | `assets/eval-dumbbell/` |
| Where should the cut-off be? | Threshold explorer | `assets/threshold-explorer/` |
| Can I trust its confidence? | Calibration with score histogram | `assets/calibration/` |
| Does the average describe anyone? | Beeswarm and histogram | `assets/beeswarm/` |
| What are people asking, and what have we missed? | Embedding map | `assets/embedding-map/` |
| Who overtook whom? | Bump chart | `assets/bump-chart/` |
| Has the input moved since training? | Drift ridgeline | `assets/drift-ridgeline/` |
| What is it doing right now? | Live stream with state timeline | `assets/live-stream/` |
| How has the mix of requests changed? | Streamgraph | `assets/streamgraph/` |
| Where did it hesitate? | Token inspector | `assets/token-inspector/` |

## Five habits that matter more than the chart

**1. Say how sure you are.** A score from 200 examples is an estimate. Show an interval: a range that would usually contain the true value if you repeated the test. No interval means the reader assumes there is none.

**2. Compare like with like.** If two systems answered the same questions, compare them question by question (a *paired* comparison). It is far more sensitive than comparing two separate intervals. Two intervals can overlap while the paired difference is clearly not zero.

**3. Know the base rate.** The base rate is how common the thing is. If 3 in 100 payments are fraud, a model that says "honest" every time is 97% accurate and useless. Look at precision and recall, and draw the line that guessing would reach.

**4. Keep the raw values in sight.** Smoothing and averaging hide spikes, and a spike may be the thing you need to see. If you smooth, say by how much, and leave the raw values behind it.

**5. Choose on one set, report on another.** A threshold, prompt or model picked because it scored best on a test set will look better there than it really is. Keep a second set you only look at once.

## Words you will meet

| Word | Meaning |
|---|---|
| Precision | Of the cases the model flagged, the share that were right to flag. |
| Recall | Of the cases that should have been flagged, the share it caught. |
| False alarm rate | Of the cases that should have passed, the share it flagged. |
| ROC curve | Recall against false alarm rate, at every threshold. |
| ROC area (AUC) | The chance that a random positive case scores above a random negative one. Ties count half. 0.5 is guessing. |
| Average precision | Precision averaged along the recall axis. It moves with the base rate, so only compare it on the same data. |
| Calibration | Whether "80% sure" is right about 80% of the time. |
| Expected calibration error | The average gap between claimed and observed, over bins of confidence, weighted by how full each bin is. |
| Seed | The starting number for a random process. Runs that differ only by seed show how much luck is involved. |
| PSI | Population stability index. One number for how far a distribution has moved from a reference. 0 means not at all. |
| Perplexity | How doubtful a language model was over a text, on average. 1 means no doubt. |

## Trap by trap

**Loss curves.** One run against one run tells you little. Run several seeds and draw the band from lowest to highest. A lead smaller than the band may be luck. A lower loss is also not the same as a more useful model, so check the task scores too.

**Evaluation comparisons.** An overall average can rise while one task collapses. Always look task by task. If you test twelve tasks at a 95% level, expect that one will sometimes look changed by chance alone. A task with a handful of items gets no verdict: collect more.

**Thresholds.** There is no correct threshold without a cost for each kind of mistake. Write the two costs down, even roughly. A high ROC area can go with poor precision when positives are rare.

**Calibration.** A model can be perfectly calibrated and useless (it says "3% fraud" for every payment), or very good at ranking and badly calibrated. They are different things. The error figure also changes with the number of bins, so report the bins with it.

**Averages of times and costs.** These usually have a long tail or two separate groups. Report the median and a high percentile, and draw the spread.

**Embedding maps.** Squeezing hundreds of dimensions into two distorts distances. Use the map to find groups worth reading, then read the items. Do not say one group is "twice as far" from another.

**Rankings.** A rank hides the size of the gap. First and second may be the same score within noise.

**Drift.** A shifted input does not prove worse answers. It tells you to check them. PSI depends on the bins, so keep them fixed from the reference.

**Live views.** An old value shown as if it were current is worse than no value. Mark it stale. A missing reading is a gap, never a zero.

**Streams and stacked areas.** Only the bottom band has a flat base, and a streamgraph has none. Use them for the overall shape. For exact comparison, use separate lines or a table.

**Token probabilities and attention.** A likely token is not a true one. Attention weights show where one head looked; they are not the reason for an answer.

## How the charts work

Each folder has `<id>.js` with `mount(element, {data, theme, ...})`, returning `update` and `destroy`; a React wrapper `<id>.tsx`; `data.json` with invented sample data; and `chart.json`, which says when not to use it. Copy the folder together with `assets/_ml-shared/` (statistics and the frame) and `assets/_vendor/d3/`.

Each chart sits in its own material. Pass `frame: false` for the plain chart on your page's own background: text and marks are re-inked to at least 4.5:1 against it. If the background is a picture or a gradient, also pass `background: '#rrggbb'`.

The statistics are plain functions in `assets/_ml-shared/stats.js`. AUC, average precision and calibration error were checked against scikit-learn, and Wilson intervals against SciPy. Calibration bins include their lower edge, so a value exactly on an edge can land one bin higher than in another library.

Choices made in these charts that are ours, not laws: no verdict under 20 paired items, no calibration headline under 30 items, no PSI under 100 values, and drift colours from 0.1 and 0.25.
