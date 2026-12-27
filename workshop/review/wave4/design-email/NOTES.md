# design-email, stage 1

Three finished emails: a booking with a calendar file, an order confirmation and an invitation. Each is shown at 600 px, on a phone, in dark mode and with pictures off. Start with `all-three.webp`.

## What the pictures are
Chromium, not a mail program. Web fonts show in the first three views. The "pictures off" view blocks pictures and web fonts, so it shows the fallback faces. Nothing was sent, and nothing was opened in Outlook, Gmail or Apple Mail.

## Weak spots
- Gmail and Windows Outlook ignore the dark design. Forced dark mode in phone apps is not shown.
- With pictures off, a full-width picture leaves a tall empty block above the headline.
- The invitation is dark by design, so its dark version differs very little.
- Web fonts reach few programs (mainly Apple Mail). Gmail readers get the fallback faces.
- The Outlook conditional code (fixed width, button padding) is untested.
- caniemail.com, Google and Microsoft pages were blocked. Support figures come from the caniemail data in the npm package. Gmail clipping is unverified.

## Dropped
- A bulletproof button drawn in VML: a padded table cell is simpler. Corners are square in Windows Outlook.
- Picture headlines: all words are live text.

## Still to do
Sign-in code, receipt, newsletter, delivery delayed, password changed, and fuller references.
