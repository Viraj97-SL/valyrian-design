/** A recorded answer, sample data. `recording` plays it back the way a model sends it: a few letters at a time. */
export const QUESTION = 'Recall dropped after we moved from 800 to 300 token chunks. How do I test it properly?';
export const EARLIER = [{ question: 'Is it expected that smaller chunks retrieve worse?', answer: 'It can happen. A 300 token piece often holds half an answer: the question matches one half and the fix sits in the other. Test it before you change it back.' }];
export const ANSWER = `Keep the questions and the judgements fixed, and change **one thing**: the chunking. Score both indexes with recall at $k$, the share of the passages that matter which reach the top $k$:

$$
\\text{recall@}k = \\frac{|\\text{relevant} \\cap \\text{retrieved}_k|}{|\\text{relevant}|}
$$

## What to compare

| Setting | Chunks | Recall@5 | ms |
|---|--:|--:|--:|
| 800 tokens, no overlap | 4,120 | 0.81 | 38 |
| 300 tokens, no overlap | 10,870 | 0.69 | 44 |
| 300 tokens, 60 overlap | 13,560 | 0.78 | 47 |

Judge by article, not by chunk, or smaller chunks will look worse just because there are more of them:

\`\`\`python
def recall_at_k(results, gold, k=5):
    # score articles, so chunk size cannot skew it
    hits = [gold[q] in {r.article_id for r in res[:k]}
            for q, res in results.items()]
    return sum(hits) / len(hits)
\`\`\`

Then read the failures:

1. List the questions only the old index gets right.
2. Open five of them and look at where the answer was split.
3. If headings got cut off from their text, put the heading at the top of every chunk.

These numbers are sample data. The idea of recall is explained [in any retrieval textbook](https://en.wikipedia.org/wiki/Precision_and_recall).`;

export const chunks = text => text.match(/\s*\S{1,5}|\s+/g) ?? [];

export const recording = (text = ANSWER, pace = 28) => async function* (signal) {
  for (const chunk of chunks(text)) {
    await new Promise(done => setTimeout(done, pace));
    if (signal?.aborted) return;
    yield chunk;
  }
};
