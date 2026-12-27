---
name: design-email
description: Finished HTML emails that look designed and still hold up in mail programs, for bookings with a calendar file, order confirmations and invitations, each built from one source into table layout HTML, a plain-text version and, where needed, an .ics file, with a checker for size, alt text, contrast, unsupported CSS and links. Use this skill when the user wants a transactional or marketing email, an email template, or wants an existing email checked before sending.
license: MIT
compatibility: Node 22 or later, no packages. Preview pictures need Playwright with Chromium.
metadata:
  version: "0.9.0"
---

# Email

This skill never sends anything. It writes files for the user's own mail service.

None of the templates has been opened in real Outlook, Gmail or Apple Mail. Say so, and ask the user to send themselves a test before a real send.

## Templates

| Source in `assets/templates/` | For | Sample business |
|---|---|---|
| `booking-calendar.mjs` | A booking, with a calendar file | A small hotel |
| `order-confirmed.mjs` | An order for goods made to order | A furniture shop |
| `invitation.mjs` | An invitation with two replies and a ticket | A music festival |

Built copies are in `assets/built/`: `email.html`, `email.txt`, `subject.txt` and any `.ics`.

## Work in this order

1. Say what the reader must learn or do, in one line. That goes in the subject and the first screen.
2. Take the nearest template. Change the facts first, the colours and pictures second, the layout last.
3. Put the pictures and fonts on your own host, as JPEG or PNG.
4. Build, check, then look at the previews.

```sh
node scripts/build.mjs invitation --assets https://your.host/email/ --out out
node scripts/check.mjs out/invitation --sending
node scripts/preview.mjs invitation --out previews
```

`--sending` fails the check while any sample address is left.

## One source, every version

A template exports `subject`, `preheader`, `theme`, `rows(k)`, `plain` and, if wanted, `calendar`. `k` gives `band`, `text`, `picture`, `dayNight`, `button`, `link` and `table`, all with styles written inline. Keep the words of `rows` and `plain` the same: take both from the same constants.

## Rules

- Live text for anything the reader needs. A picture never carries the date, the price or the button.
- Every picture has alt text, width and height. Look at the email with pictures off.
- Buttons are coloured table cells, not pictures.
- Dark mode is an extra, because Gmail and Windows Outlook ignore it. Design the light email first.
- Marketing mail needs an unsubscribe link and the sender's address. The law differs by country: ask.
- No real names, prices or people in samples.

What mail programs support, with dates and what is not verified, is in `references/support.md`.
