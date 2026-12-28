---
name: design-pieces
description: Finished interactive parts for websites that look and move like real objects. Heroes, buttons, menus, cards, forms (dates, long lists, codes, uploads, payment card), search, picture galleries, before and after, scroll effects, page transitions, timelines, maps, footers, 404 and empty states, loaders, bento grids, marquees and text effects, plus a kit for AI products with a streaming chat answer, a message box with cost, checkable sources, an agent run timeline, an approval gate, a memory panel and blind comparison. Each has a live demo, source, a React wrapper and a ready prompt. Use this skill when the user wants a memorable or tactile component, a hero, gallery, form, footer or 404 page, something that moves on scroll, a 3D or WebGL object, or an interface for a chatbot, assistant, RAG or agent.
license: MIT
compatibility: Browser components using WebGL. Framework-free modules with React wrappers. Demos need a local web server.
metadata:
  version: "0.11.0"
---

# Pieces

One object, well lit, that does one thing perfectly when touched.

KB is the piece's own files. Pieces marked three.js share one more file of about 730 KB, before compression, however many you use.

<!-- table:start -->
| Folder in `assets/` | Kind | Use it for | KB | three.js | Your colour |
|---|---|---|---|---|---|
| `approval-gate` | AI | Approve an agent's action before it happens | 147 |  |  |
| `checked-sources` | AI | An answer with citations a reader can check | 342 |  |  |
| `judge-two` | AI | Compare two model answers without knowing which is which | 197 |  | yes |
| `memory-drawer` | AI | What an assistant remembers, to read, correct and empty | 254 |  |  |
| `message-box` | AI | Write a prompt and see its cost and size before sending | 172 |  | yes |
| `run-timeline` | AI | An agent's run, to scale in time and cost | 134 |  |  |
| `streaming-answer` | AI | Show a model's answer as it arrives | 220 |  | yes |
| `brass-bell` | Button | Call for help or send a request | 170 |  |  |
| `button-set` | Button | Everyday actions on an ordinary page | 240 |  |  |
| `carabiner` | Button | Add to a pack, basket or list | 300 |  |  |
| `carbon-copy` | Button | Copy a code or a short text | 183 |  |  |
| `citrus-slice` | Button | Like, vote or count | 266 |  |  |
| `crystal-key` | Button | Main call to action | 451 | yes |  |
| `door-knocker` | Button | Call, notify, ask to enter | 386 | yes |  |
| `dough-button` | Button | Order from a bakery or book a bake | 436 |  |  |
| `gold-coin` | Button | Choose between two options | 466 | yes |  |
| `key-switch` | Button | Main action, developer or hardware product | 257 | yes | yes |
| `lantern` | Button | Light and dark theme switch | 142 | yes |  |
| `matchbox-toggle` | Button | Showing and hiding a message or offer | 230 |  |  |
| `obsidian-hold` | Button | Hold to confirm something that cannot be undone | 190 | yes |  |
| `passport-stamp` | Button | Confirm, check in or collect | 131 |  |  |
| `rope-clasp` | Button | Ask for an invitation or join a list | 475 |  |  |
| `wax-seal` | Button | Submit, sign or send | 267 | yes | yes |
| `wood-toggle` | Button | Settings, on and off | 69 |  | yes |
| `zip-reveal` | Button | Reveal an offer or hidden content | 387 |  |  |
| `astrolabe` | 3D | Hero object, live clock | 127 | yes |  |
| `crystal-ball` | 3D | Ask a question, wait for an answer | 270 |  |  |
| `dragon-egg` | 3D | Hero object that wakes when held | 159 | yes |  |
| `enamel-line` | 3D | Line chart | 86 |  | yes |
| `fate-die` | 3D | Random choice | 180 | yes |  |
| `marble-bars` | 3D | Bar chart, small | 145 | yes | yes |
| `paper-globe` | 3D | Places on a map: offices, travel, shipping | 258 | yes | yes |
| `perfume-bottle` | 3D | Product hero, turned by hand | 183 |  |  |
| `vinyl-player` | 3D | Audio player | 240 | yes |  |
| `book-spines` | Navigation | Site menu or tabs, up to a shelf of books | 152 | yes |  |
| `drawer-nav` | Navigation | Site navigation, catalogue or archive | 163 |  |  |
| `moon-phases` | Navigation | Dock or tabs, up to five | 213 |  |  |
| `fold-menu` | Navigation | Big menu for a large site, full-screen menu on phones | 181 |  |  |
| `stitch-contents` | Navigation | Table of contents with reading progress | 340 |  |  |
| `sunlit-steps` | Navigation | Steps in a checkout or setup | 268 |  |  |
| `terrazzo-tabs` | Navigation | Segmented control, tabs | 191 |  | yes |
| `compass-nav` | Navigation | Section navigation | 181 | yes |  |
| `grimoire-tabs` | Navigation | Tabs with reading content | 238 | yes |  |
| `keyring` | Navigation | Site menu | 122 | yes |  |
| `ceramic-card` | Card | Two-sided card | 236 |  | yes |
| `instant-photo` | Card | Photo card or gallery item | 314 | yes | yes |
| `luggage-tag` | Card | Contact or booking details | 270 |  |  |
| `price-tag` | Card | Price and product details | 600 |  | yes |
| `sealed-letter` | Card | Invitation or message | 249 | yes |  |
| `foil-card` | Card | Membership, prize or profile card | 175 | yes | yes |
| `ticket-tear` | Card | Confirming a booking | 360 |  |  |
| `balance-scales` | Input | Split between two things | 64 | yes | yes |
| `card-counter` | Input | Show a card being filled in beside a payment provider's hosted fields | 92 |  |  |
| `choice-sets` | Input | Choose one or several on an ordinary form | 51 |  |  |
| `code-tiles` | Input | Sign in with a code sent by email or text | 92 |  |  |
| `film-camera-dial` | Input | Choose one of up to eight options | 360 |  |  |
| `glass-search` | Input | Search | 169 |  | yes |
| `hourglass` | Input | Set and run a timer | 123 | yes | yes |
| `proof-search` | Input | Command search that forgives typing mistakes | 325 |  |  |
| `quill-ink` | Input | Signature | 109 | yes |  |
| `rune-dial` | Input | Code entry | 55 | yes |  |
| `safe-dial` | Input | PIN entry or a protected section | 560 |  |  |
| `drawer-select` | Input | Choose one or several from a list, short or very long | 96 |  |  |
| `stay-diary` | Input | Choose the nights of a stay, with prices, closed days and a shortest stay | 228 |  |  |
| `studio-fader` | Input | One value on a scale | 244 | yes | yes |
| `upload-folder` | Input | Add files to a form, with progress, failure and retry | 112 |  |  |
| `candle-timer` | Loader | Progress or a slow countdown | 180 |  |  |
| `clay-loader` | Loader | Progress or an endless wait | 99 |  | yes |
| `ember-ring` | Loader | Progress as a ring | 430 |  |  |
| `espresso-pour` | Loader | Progress | 234 |  |  |
| `frost-thaw` | Loader | Progress that can go back | 621 |  |  |
| `potion` | Loader | Progress, short waits | 95 | yes | yes |
| `tea-steep` | Loader | Progress, for a few minutes of waiting | 300 |  |  |
| `balloon-words` | Text | Celebration heading | 99 |  |  |
| `embroidered-title` | Text | Crafted heading that sews itself in | 175 |  |  |
| `gold-leaf` | Text | Heading uncovered by rubbing | 210 |  |  |
| `letterpress-title` | Text | Heading in any words, for print, craft or events | 235 |  |  |
| `molten-title` | Text | Opening title with a build-up | 211 |  |  |
| `moon-ink` | Text | Quiet, dark heading | 185 |  |  |
| `neon-sign` | Text | Sign or heading that switches on | 34 |  |  |
| `split-flap` | Text | Changing words: times, status, counts | 447 | yes |  |
| `crystal-cavern` | Background | Full-screen dark scene | 117 |  |  |
| `leaf-shadow` | Background | Warm, quiet backdrop that text stays readable on | 360 |  |  |
| `mist-valley` | Background | Full-screen dark scene | 319 | yes |  |
| `night-sea` | Background | Full-screen dark scene | 153 |  |  |
| `pool-water` | Background | Sunlit water behind words | 250 |  |  |
| `rain-window` | Background | Full-screen scene over your own picture | 174 |  |  |
| `sand-garden` | Background | Pale, calm scene | 91 |  |  |
| `silk-field` | Background | Quiet moving cloth behind words | 48 |  |  |
| `water-light` | Background | Calm, bright backdrop for a headline | 319 |  |  |
| `window-blinds` | Background | Sunlit scene that also sets a value | 295 |  |  |
| `door-sign` | Call to action | Asking people to ring, or to write when you are shut | 324 |  |  |
| `key-cabinet` | Call to action | Showing what is left and taking a booking | 246 |  |  |
| `post-slot` | Call to action | Asking for a quote | 277 |  |  |
| `queue-ticket` | Call to action | Joining a waiting list | 186 |  |  |
| `visitors-book` | Call to action | Asking for an email address | 391 |  |  |
| `press-web` | Marquee | News and notices | 208 |  | yes |
| `rope-tags` | Marquee | Client and partner names | 352 |  | yes |
| `washing-line` | Marquee | Marquee of pictures | 278 |  | yes |
| `woven-ribbon` | Marquee | Strip between sections | 139 |  | yes |
| `chocolate-tray` | Bento | Features or services shown by importance | 136 |  | yes |
| `leaded-glass` | Bento | Features or services shown by importance | 198 |  | yes |
| `milled-aluminium` | Bento | Features or services shown by importance | 100 |  | yes |
| `type-case` | Bento | Features or services shown by importance | 132 |  | yes |
| `card-index` | Content | Questions and answers | 288 |  |  |
| `guest-pages` | Content | Real quotations, with their source | 236 |  |  |
| `meter-count` | Content | One true number with its source | 341 |  | yes |
| `price-scale` | Content | Usage pricing | 144 |  |  |
| `time-rule` | Content | Timeline drawn to scale, with zoom | 215 |  |  |
| `tracing-compare` | Content | Compare two options and show only what differs | 75 |  | yes |
| `cookie-choice` | Feedback | Ask about optional cookies honestly | 40 |  | yes |
| `slip-undo` | Feedback | Undo after a delete | 450 |  | yes |
| `stack-sheet` | Feedback | Confirm or read something in a dialog | 182 |  | yes |
| `relief-map` | Map | Map of places without outside tiles, with a list | 155 |  |  |
| `opening-picture` | Scroll | Let one picture take the whole window | 242 |  |  |
| `reading-stack` | Scroll | Walk through a few steps while keeping the earlier ones in reach | 130 |  |  |
| `sounding-line` | Scroll | Travel a single measure from one end to the other | 326 |  |  |
| `taken-apart` | Scroll | Show what something is made of, a part at a time | 427 |  |  |
| `travelling-print` | Scroll | Open a picture into its own page and come back to where you were | 302 |  |  |
| `contact-sheet` | Gallery | Picture gallery for choosing favourites | 72 |  | yes |
| `light-table` | Gallery | Picture gallery with a magnifying loupe | 64 |  | yes |
| `sample-book` | Gallery | Picture gallery you leaf through | 131 |  | yes |
| `slide-drawer` | Gallery | Picture gallery you search and leaf through | 82 |  | yes |
| `turning-slats` | Gallery | Before and after comparison | 140 |  | yes |
| `hero-cider-flight` | Hero | First screen for a maker with a range to taste | 303 |  |  |
| `hero-ferry-window` | Hero | First screen for a timetabled service | 621 |  |  |
| `hero-joiner-bench` | Hero | First screen for a craft or trade with several services | 462 |  |  |
| `hero-move-sentence` | Hero | First screen for a quoted service | 265 |  |  |
| `hero-paint-room` | Hero | First screen for a paint or surface seller | 275 |  |  |
| `hours-footer` | Footer | A footer that shows whether you are open, by your own clock | 253 |  |  |
| `ink-colophon` | Footer | A colophon that hands over the site colours and says what can be read on them | 95 |  |  |
| `tide-footer` | Footer | A footer for a place that lives by the tide: the water stands at its height now | 164 |  |  |
| `lost-signpost` | Empty state | A 404 page that guesses which page was meant | 204 |  |  |
| `order-rail` | Empty state | An empty orders screen that teaches by sending a test order | 210 |  |  |
| `returned-letter` | Empty state | A 404 page where the mistyped address comes back as post | 167 |  |  |
| `wet-paint` | Empty state | A maintenance page that says when you will be back and what still works | 221 |  |  |
<!-- table:end -->

## Use a piece

1. Pick two or three by what they have to do, and open each `still.webp` or its row in `references/catalogue.md`. If the object does not belong to the subject, use a plain control. Then read `assets/<id>/piece.json`. It lists the files, what to touch, and a prompt that describes how it was made.
2. Copy the folder and `assets/_shared/` with its licence. Import `mount` from `<id>.js`, or use the React wrapper.
3. **Match the page.** Pieces marked under "Your colour" take `stage: '#f3ecdf'` and come out in exactly that colour, with their shadows and lettering adjusted. Add `edge: 'fade'` to lose the rectangle. For any other piece, take the page's colour from the piece, or give it a full-width band of its own.
4. Pass your own words, colours and callbacks through the options. They are documented at the top of the file.
5. Use one or two on a page, and keep everything around them quiet. Load below the fold only when needed.
6. Try it on a real phone. If it stutters, lower the pixel ratio option first.

To see them, run `npm start` in the repository and open the address it prints. Browsers block these modules when a file is opened directly.

## Make a new one

For anything that moves with scrolling, read `references/movement.md` first: when to move, for how long, and what never to move.

Read `references/making-pieces.md`. Take the object from the client's own world. The pieces here share a world of myth and old instruments, and that will not suit a dentist.
