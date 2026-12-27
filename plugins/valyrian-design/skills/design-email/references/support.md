# What mail programs support

Nothing here, and none of the templates, has been opened in real Outlook, Gmail or Apple Mail. The pictures in this project come from Chromium.

## Where this comes from

The table is from the data of caniemail.com as published in the npm package `caniemail` 2.0.2 (published 17 May 2026; the data says it was last updated 13 May 2026). It was read on 27 December 2026. The website itself could not be opened from the machine that wrote this.

Each feature has its own test date, and many tests are old. "Windows Outlook" means the desktop program that draws with Word (tested as 2019).

| Feature | Gmail web | Apple Mail | Windows Outlook | Outlook.com | Tested | What the templates do |
|---|---|---|---|---|---|---|
| `prefers-color-scheme` | no | yes | no | yes | Mar 2023 | Dark colours are an extra. The light email must stand on its own |
| `@font-face` | no | yes | partial | no | Dec 2023 | Web fonts are kept from Windows Outlook. Every face has a fallback |
| `<style>` | partial | yes | partial | yes | Jul 2023 | All layout is inline. The block stays under 16 KB |
| `@media` | partial | yes | no | partial | Dec 2023 | The email is fluid without it |
| `max-width` | yes | yes | tables only | yes | Aug 2019 | A fixed table is added for Outlook in a conditional comment |
| `padding` | yes | yes | table cells only | yes | Jul 2019 | Padding is on cells. Buttons use `mso-padding-alt` |
| `border-radius` | yes | yes | no | yes | Mar 2021 | Corners turn square in Outlook. Nothing depends on them |
| Background pictures | yes | yes | no | yes | Jul 2023 | Not used |
| `display: flex` | yes, partial in the apps | yes | no | yes | Nov 2021 | Not used |
| `position` | no | partial | no | partial | May 2021 | Not used |
| WebP | partial | yes | no | yes | Feb 2021 | Not used |
| SVG pictures | no | yes | yes | yes | Jan 2023 | Not used |
| Inline `<svg>` | no | partial | no | no | Feb 2020 | Not used |
| JPEG and PNG | yes | yes | yes | yes | Feb 2020 | All pictures |

Gmail's results may differ for accounts that are not Google accounts, and for its phone apps.

## Where Gmail cuts a message

At about 102 kB of HTML, as far as anyone outside Google has measured. Source: the issue "Gmail clips emails at 102 kB or with special characters", [hteumeuleu/email-bugs#41](https://github.com/hteumeuleu/email-bugs/issues/41), opened 17 May 2018 and read on 27 December 2026. It is a community report, not Google's documentation:

- the author notes that nobody seems to know where the number comes from;
- one tester saw messages cut at smaller sizes;
- the weight counted is that of the HTML before Gmail filters it. Pictures hosted elsewhere do not count.

So treat 100 KB as a ceiling, not a target. The checker fails above it. The templates are between 8 and 21 KB.

## Not verified

- **Forced dark mode.** Some phone apps recolour an email themselves. This was not tested or sourced, and the dark previews do not show it.
- **The `[data-ogsc]` rules** for Outlook.com follow a common practice that the data mentions only in part.
- **Alt text styling** with pictures off varies by program. Some may show their own placeholder instead.
- **The calendar files** follow the iCalendar format (RFC 5545) from memory and were not imported into any calendar.

## Test it yourself

1. Host `assets/pictures` and `assets/fonts`, then build with `--assets https://your.host/email/`.
2. Run `check.mjs` with `--sending`.
3. Send it from your own mail service to addresses you own: Gmail on the web and on a phone, Apple Mail, Outlook on Windows, Outlook.com.
4. In each: look with pictures blocked, then in dark mode, then at a narrow width.
5. Press every link and button. Reply, and see that a person gets it.
6. In Gmail, check that no "Message clipped" notice appears.
7. Open the calendar file in two calendars and check the day and time.
8. Read the plain-text part (most programs can show the original message).
9. For marketing mail, check that the unsubscribe control at the top works in one press.
10. Print the receipt.
