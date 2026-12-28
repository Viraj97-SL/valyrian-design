---
name: design-email
description: Finished HTML emails that look designed and still hold up in mail programs, for bookings with a calendar file, order confirmations, receipts, sign-in codes, password notices, delays, newsletters and invitations, each built from one source into table layout HTML, a plain-text version and, where needed, an .ics file, with a checker for size, alt text, contrast, unsupported CSS and links. Use this skill when the user wants a transactional or marketing email, an email template, or wants an existing email checked before sending.
license: MIT
compatibility: Node 22 or later, no packages. Preview pictures need Playwright with Chromium.
metadata:
  version: "0.12.0"
---

# Email

This skill never sends anything. It writes files for the user's own mail service.

None of the templates has been opened in real Outlook, Gmail or Apple Mail. Say so, and ask the user to send themselves a test before a real send.

## Templates

| Source in `assets/templates/` | For | Sample business | Character |
|---|---|---|---|
| `booking-calendar.mjs` | A booking, with a calendar file | Small hotel | Picture-led |
| `order-confirmed.mjs` | Goods made to order | Furniture shop | Picture-led |
| `invitation.mjs` | An invitation with two replies | Music festival | Picture-led, marketing |
| `newsletter.mjs` | A monthly letter | Watchmaker | Words first, marketing |
| `delivery-delayed.mjs` | A late delivery and the choices | Furniture shop | Quiet |
| `receipt.mjs` | A receipt that prints on one page | Restaurant | Quiet |
| `sign-in-code.mjs` | A one-time code | Strength studio | Quiet |
| `password-changed.mjs` | A security notice | Music festival | Quiet |

Built copies are in `assets/built/`: `email.html`, `email.txt`, `headers.txt` and any `.ics`. Open `assets/preview.html` to see all eight at 600 px, on a phone, in dark mode and with pictures off.

A service email has one task and no large picture. Keep pictures for mail that shows a thing someone bought or may come to.

## Work in this order

1. Say what the reader must learn or do, in one line. That goes in the subject and the first screen.
2. Take the nearest template. Change the facts first, the colours and pictures second, the layout last.
3. Put the pictures and fonts on your own host, as JPEG or PNG.
4. Build, check, then look at the previews.

```sh
node scripts/build.mjs invitation --assets https://your.host/email/ --out out
node scripts/check.mjs out/invitation --sending
node scripts/preview.mjs invitation --out previews
node scripts/gallery.mjs
```

`check.mjs` gives the file, the line and what to change for each problem. `--sending` also fails while any sample address is left. `assets/bad-email/` is a broken email with its report in `report.txt`.

## One source, every version

A template exports `kind`, `from`, `replyTo`, `subject`, `preheader`, `theme`, `rows(k)`, `plain` and, if wanted, `calendar`, `unsubscribe` and `printable`. `k` gives `band`, `text`, `picture`, `dayNight`, `button`, `link` and `table`, all with styles written inline. Keep the words of `rows` and `plain` the same: take both from the same constants.

## Rules

- Live text for anything the reader needs. A picture never carries the date, the price or the button.
- One `<h1>`, a preview line that adds to the subject, `lang`, and a reply address a person reads.
- Every picture has alt text and a width, and no height, so that with pictures off the alt text reads as a caption.
- Plain words in normal case. No small capital labels.
- Buttons are coloured table cells, not pictures.
- Dark mode is an extra, because Gmail and Windows Outlook ignore it. Design the light email first.
- Marketing mail needs a visible unsubscribe link, the two headers and the sender's address. Service mail has no unsubscribe header. The law differs by country: ask.
- No real names, prices or people in samples.

Headers and unsubscribing: `references/sending.md`.

## What works where

From caniemail data in the npm package `caniemail` 2.0.2, dated 13 May 2026. Test dates for single features are older: see `references/support.md`, which also has the Gmail size limit and how to test an email yourself.

| You can use | Gmail web | Apple Mail | Windows Outlook | Outlook.com |
|---|---|---|---|---|
| Tables, inline colour, JPEG and PNG | yes | yes | yes | yes |
| Rounded corners | yes | yes | no | yes |
| `max-width` | yes | yes | tables only | yes |
| Media queries | partial | yes | no | partial |
| Dark mode query | no | yes | no | yes |
| Web fonts | no | yes | partial | no |
| Background pictures | yes | yes | no | yes |
| Flexbox | yes | yes | no | yes |
| Positioning | no | partial | no | partial |

Nothing in this skill was opened in a real mail program.
