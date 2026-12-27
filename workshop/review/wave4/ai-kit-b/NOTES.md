# ai-kit: message box, streaming answer, judge two answers

Pieces: `message-box`, `streaming-answer`, `judge-two`. The chat page that joins them: `design-pieces/assets/streaming-answer/chat.html`.
All data is sample data. `built-*.webp` are the working pieces. The other pictures are the approved stage 1 stills.

One physical idea each:
- **Message box:** a steel rule shows the context window to scale.
- **Streaming answer:** paper feeds up from a platen, which turns only while words arrive.
- **Judge:** the names are under kraft tape until the verdict is saved.

The renders come from `mock/scene.py`, cut by `mock/slice.py` (both need their paths set).

## Tested
`tests/ai-kit-b.test.mjs` covers the reader, safety, redraws, announcements, sums, the interval and the 20 connection lines.
By hand in Chromium: keyboard, touch emulation, scroll hold, stop and carry on, failures, drop and paste, reduced motion, 320 and 390 px.

## Needed from whoever merges
`npm test` fails two tests until the generated files are rebuilt: the piece count in README, and `npm run build:showcase`.
`AI` is a new category. `chat.html` works from the repository, where the three folders sit side by side; `add` does not copy it.

## Not done or not verified
- No real screen reader, no real phone, no Safari or Firefox.
- No real provider was called. The connection code was run against a stand-in.
- The markdown reader is our own and covers what answers commonly use. No footnotes, setext headings or raw HTML.
- Token counts are a four-characters estimate unless the page passes a counter. PDFs are not counted.
- Blind means hidden in the interface, not from someone reading the page source.

## Dropped
- Highlighting library and KaTeX: small own versions, so there is nothing to install.
- A drawn 3D scene per piece: one rendered object each reads better for a tool used for hours.
