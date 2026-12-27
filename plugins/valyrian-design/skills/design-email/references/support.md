# What mail programs support

Nothing here, and none of the templates, has been opened in real Outlook, Gmail or Apple Mail. The pictures in this project come from Chromium. Test in the programs your readers use before you rely on a design.

## Where this comes from

The figures are from the data of caniemail.com as published in the npm package `caniemail` 2.0.2. The data says it was last updated on 13 May 2026. It was read on 27 December 2026. The website itself, and Google's and Microsoft's own pages, could not be opened from the machine that wrote this.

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
| WebP | partial | yes | no | yes | Feb 2021 | JPEG only |
| SVG pictures | no | yes | yes | yes | Jan 2023 | Not used |
| Inline `<svg>` | no | partial | no | no | Feb 2020 | Not used |

Gmail's test results may differ for accounts that are not Google accounts, and for its phone apps.

## Not verified

- **Gmail clipping.** It is widely said that Gmail cuts off a message whose HTML is over about 102 KB. No source for this could be opened. The checker's limit is 100 KB, and the templates are near 20 KB.
- **Forced dark mode.** Some phone apps recolour an email themselves, whatever it asks for. This was not tested or sourced, and the dark pictures do not show it.
- **The `[data-ogsc]` rules** for Outlook.com follow a common practice that the data mentions only in part.
- **The calendar files** follow the iCalendar format (RFC 5545) from memory and were not imported into any calendar.
