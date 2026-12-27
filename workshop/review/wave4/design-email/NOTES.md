# design-email, stage 2

Eight emails. Start with `all-eight-600.webp`, then `all-eight-pictures-off.webp`, `all-eight-phone.webp` and `all-eight-dark.webp`. Each email also has its own four pictures. The skill's `assets/preview.html` shows all eight with a switch for the four views.

## What the pictures are
Chromium, not a mail program. "Pictures off" blocks pictures and web fonts. Nothing was sent, and nothing was opened in Outlook, Gmail or Apple Mail.

## The lead's notes
1. Pictures off: no heights on pictures, and wide ones caption themselves at 28 px.
2. Small capital labels removed.
3. Flags now hang from a line.
4. Five quiet emails. The receipt prints on one page of A4 in Chromium.
5. Preview line, one h1, language, reply address. Headers in `headers.txt`, explained in `references/sending.md`.
6. The checker gives file, line and fix, tested on `assets/bad-email/`.
7. Support table, package date and self-test list.
8. `assets/preview.html`.

## Weak spots
- The 102 kB Gmail figure comes from a community issue on GitHub, not from Google.
- RFC 2369 and RFC 8058 could not be opened. The header text is from memory and says so.
- Gmail and Windows Outlook ignore the dark design.
- Outlook conditional code, the `[data-ogsc]` rules and the calendar files are untested.
- With pictures off, long alt text on a wide picture runs close to the edges, and Chromium draws its broken-picture mark.
- The newsletter's pictures are render close-ups, not photographs.

## Dropped
- VML buttons: a padded cell is simpler. Corners are square in Windows Outlook.
- A map of where a password was changed from: a guess drawn as a map looks certain.
