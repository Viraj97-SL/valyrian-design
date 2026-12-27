/** Sample data: a conversation so far, a draft, three files and two made-up models with made-up prices. */
export const MODELS = [
  { id: 'sample-large', name: 'Sample model, large', contextWindow: 64000, inputPerMillion: 3, outputPerMillion: 15 },
  { id: 'sample-small', name: 'Sample model, small', contextWindow: 32000, inputPerMillion: 0.25, outputPerMillion: 1.25 },
];
export const HISTORY = [
  { id: 1, label: 'Here is how our support bot is built', tokens: 9200 },
  { id: 2, label: 'Which chunk size should we start with?', tokens: 5400 },
  { id: 3, label: 'Recall dropped after we moved to 300 token chunks', tokens: 3800 },
];
export const LAST = { id: 3, text: 'Recall dropped after we moved from 800 to 300 token chunks. Is that expected?' };
export const DRAFT = 'Here are 200 real questions with the article that answers each one. Change the script so it reports recall at 5 for both chunk sizes, side by side, and list the questions that only the old index gets right.';

const filler = (line, bytes) => line.repeat(Math.ceil(bytes / line.length)).slice(0, bytes);
export const sampleFiles = () => [
  new File([filler('def evaluate(index, questions):\n    ...\n', 4400)], 'eval_retrieval.py', { type: 'text/x-python' }),
  new File([filler('how do I change my card?,billing-014\n', 37600)], 'support_queries.csv', { type: 'text/csv' }),
  new File([new Uint8Array(200000)], 'call-recording.mov', { type: 'video/quicktime' }),
];
