# Component research (27 Dec 2026)

## 0. How to read this
- [read] = file or page I opened. [snippet] = only a search-result summary, not opened, treat as unverified.
- Blocked by this session's network, so NOT opened: ui.aceternity.com, skiper-ui.com, 21st.dev, hover.dev, uiverse.io (allow these hosts to verify). I did not try reactbits.dev etc. with WebFetch after those failures; curl to them was refused, so I used their GitHub repos.
- Our inventory: 70 pieces (design-pieces/references/catalogue.md), pattern pages (design-patterns/assets), 32 templates (design-templates/assets), design-direction/references/cliches.md.

## 1. Collections, item lists, licences
| Collection | What I got | Licence | Source |
|---|---|---|---|
| Magic UI | 80 UI items | MIT | [read] https://raw.githubusercontent.com/magicuidesign/magicui/main/apps/www/registry.json , .../main/LICENSE.md |
| React Bits | Categories: Text Animations, Animations, Components, Micro, Backgrounds | MIT + Commons Clause (no selling/redistributing components, ports included) | [read] https://raw.githubusercontent.com/DavidHDev/react-bits/main/src/constants/Categories.js , .../main/LICENSE.md |
| Motion Primitives | 33 items | MIT per README (LICENSE file not found at main) | [read] https://raw.githubusercontent.com/ibelick/motion-primitives/main/public/c/registry.json , .../README.md |
| Cult UI | 154 items | MIT | [read] https://raw.githubusercontent.com/nolly-studio/cult-ui/main/apps/www/registry.json |
| Kokonut UI | 143 items (about 46 AI-chat parts) | MIT | [read] https://raw.githubusercontent.com/kokonut-labs/kokonutui/main/registry.json |
| Animate UI | Radix/Base/React Aria primitives, animated effects, backgrounds, icons | MIT + Commons Clause | [read] repo tree apps/v2/content/docs, https://github.com/animate-ui/animate-ui , LICENSE.md |
| coss (was Origin UI) | 59 UI + 532 blocks/particles | MIT (root LICENSE) | [read] https://raw.githubusercontent.com/cosscom/ui/main/apps/ui/public/r/registry.json , .../README.md |
| HeroUI v3 | Groups: Buttons, Forms, Date/Time, Navigation, Overlays, Collections, Controls, Feedback, Layout, Media, Pickers, Typography, Data Display, Colors, Utilities | Apache-2.0 (npm 3.2.9) | [read] https://raw.githubusercontent.com/heroui-inc/heroui/v3/apps/docs/content/docs/en/react/components/meta.json |
| Eldora | 39 UI + 16 blocks (header, logo-cloud x4, testimonial x3, features, cta x3, pricing x2, footer) | MIT | [read] https://raw.githubusercontent.com/karthikmudunuri/eldoraui/main/apps/www/registry.json |
| SmoothUI | about 430 component folders incl. charts | MIT | [read] repo tree packages/smoothui/components, https://github.com/educlopez/smoothui |
| Uiverse (galaxy) | 3,802 elements: Buttons 1231, Cards 726, loaders 718, Toggles 260, Inputs 226, Forms 180, Checkboxes 171, Patterns 103, Radios 102, Tooltips 62, Notifications 23 | MIT | [read] tree + https://github.com/uiverse-io/galaxy |
| 21st.dev | Category counts in repo (commit 24 Dec 2026): Heroes 73, Features 36, CTA 34, Backgrounds 33, Images 26, Scroll 24, Pricing 17, Clients 16, Testimonials 15, Footers 14, Borders 12, Nav 11, Announcements 10, Comparisons 6, Docks 6, Maps 2; UI: Buttons 130, Inputs 102, Cards 79, Selects 62, Texts 58, Sliders 45, Accordions 40, Tabs 38, Dialogs 37, Calendars 34, AI chats 30, Tables 30, Tooltips 28 ... Toasts 2, Empty states 1. Live site shows much bigger numbers (hero 1152) [snippet] | Repo MIT; each community component carries its own | [read] https://github.com/serafimcloud/21st apps/web/lib/navigation.ts; [snippet] https://21st.dev/community/components/popular |
| Aceternity | 119+ components, 185+ blocks. Text: Text Generate, Typewriter, Flip Words, Text Reveal Card, Encrypted Text, Text Flipping Board... Cards: 3D Card, Evervault, Card Stack, Wobble, Spotlight, Focus Cards, Infinite Moving Cards, Comet, Glare, Direction Aware Hover. Nav: Floating Navbar, Floating Dock, Resizable Navbar, Sticky Banner. Backgrounds: Aurora, Beams, Boxes, Meteors, Vortex, Spotlight, Sparkles, Wavy. Scroll: Sticky Reveal, Macbook Scroll, Container Scroll, Hero Parallax. Buttons: Moving Border, Hover Border Gradient, Stateful, Magnetic. Also Bento Grid, 3D Marquee, Multi Step Loader | Own licence: use in end products yes, no redistributing source or selling templates; /terms is stricter | [snippet] https://ui.aceternity.com/components , /licence , /terms |
| Skiper UI | 70-106+ (sources disagree); no category list found | Free tier needs attribution | [snippet] https://pre.skiper-ui.com/docs/quick-start |
| Hover.dev | list NOT obtained | Commercial use OK; no competing library/template product | [snippet] https://www.hover.dev/license |
| Scrolltide | Browse types: Card, Button, 3D, Input, Navigation, Loader, Background, Text; 193 named components (poetic names, e.g. Selvedge, Weft, Departures, Slide to Confirm, Toast Stack, Crate Carousel) | All rights reserved, paid. Names only | [read] https://www.scrolltide.co/components |
| Codrops 2025-26 | Sticky Grid Scroll (2 Mar 2026), GSAP Flip grid transitions (20 Jan 2026), Cloth Posters WebGPU carousel (17 Nov 2026), Infinite Loom (5 Sep 2026), Infinite Canvas (7 Jan 2026), endless scroll (28 May 2026), draggable product grid (1 Sep 2025), infinite parallax grid (11 Jun 2025), ElasticGridScroll (2025). No 2025-26 button demo found | Check each repo; some need paid GSAP plugins | [snippet] https://tympanus.net/codrops/2026/03/02/sticky-grid-scroll-building-a-scroll-driven-animated-grid/ , /2026/01/20/... , /2026/11/17/cloth-posters-webgpu/ ; [read] https://github.com/codrops/ElasticGridScroll , /Staggered3DGridAnimations (2024) |

Copying rule: learn ideas only. Never copy from Scrolltide, Aceternity, Hover, Skiper. Do not port React Bits or Animate UI code (Commons Clause).

## 2. Merged taxonomy
Counts = keyword classification of item names in Magic, React Bits, Motion Primitives, Cult, Kokonut, Eldora, Smooth, Animate (effects/backgrounds), coss UI, HeroUI. Approximate (354 names unclassified). Excludes Uiverse, 21st, Aceternity.

| Category | Count | What the best do | Overused / reads as AI | Nobody does well |
|---|---|---|---|---|
| Marquee / loop | 13 | speed tied to scroll velocity; path, 3D and drum variants (Magic marquee demos) | grey logo strip, two opposite review rows | motion with a physical cause; readable and pausable |
| Buttons | 60 (+1,231 Uiverse, 130 21st) | state in the button (loading, hold, slide to confirm) | shimmer, rainbow, border beam, glow, magnetic | a press with weight and a truthful failure state |
| Bento / cards | 60 cards | live mini-demos in cells | dark asymmetric bento with spotlight border; three icon cards | layout whose sizes encode something; good on a phone |
| CTA | about 3 explicit (Eldora); 34 in 21st | rarely more than a band | centred headline + two buttons + glow | CTA tied to live truth (seats, hours, dates) |
| Pricing / footer / feature blocks | 13 | clear tiers | 3 tiers, "Most popular" | cost for MY usage |
| Testimonials / logos / proof | 24 | scroll rows, avatar stacks | invented quote walls, fake numbers | showing provenance |
| Heroes | not separable (73 in 21st) | one object, one idea | chip + gradient headline + orbs | usable task in the hero |
| Navigation / docks | 44 | docks, morphing menus | floating pill nav, macOS dock | wayfinding on large sites |
| Tabs / segmented | 22 | shared-layout indicator | sliding pill | |
| Accordion / FAQ | 5 | plain | chevron list | searchable, answer-first FAQ |
| Stats / counters | in text 134 | rolling digits | counting stat row | a number with its source and unit |
| Timelines | 1 | - | dot-and-line zigzag | time drawn to scale (we already have this) |
| Comparison | 3 | drag slider | tick/cross table | difference-only comparison |
| Modals / drawers / popovers | 42 | origin-aware morphing | blur backdrop + zoom | |
| Toasts / notifications | 19 | stacking, swipe, promise state | stacked Sonner look | undo with visible time left |
| Command / search | 13 | keyboard first | cmd-K on a brochure site | |
| Forms / inputs | 120 | OTP, combobox, date | floating labels | forms that feel like a real document |
| Cursors / pointer | 42 | | blob, trail, splash, crosshair | effects that survive touch |
| Backgrounds | 95 | shader variety | aurora, beams, meteors, dot grid | backgrounds with a subject |
| Text effects | 134 | split/variable font | gradient, shiny, typewriter, scramble | meaning-driven motion |
| Image / gallery | 38 | 3D carousels | dome/circular gallery | |
| Scroll effects | 11 | pinned stacks | fade-up on everything | |
| Loaders / progress | 36 (+718 Uiverse) | | orbs, shimmer skeleton | honest progress |
| Device mockups | 25 | | laptop-scroll hero | |
| AI chat parts | 72 | tool calls, citations, diff review | sparkle/orb | |

AI-tell evidence: purple gradient, three-card row, bento, eyebrow chip, orbs, fade-in everywhere, stat counters, logo soup, three-tier pricing are listed at https://github.com/febbhav/signs-of-ai-design [read, README; one project's judgement]. Our cliches.md already covers most, including logo marquee.

## 3. What we lack, by category
| Category | We have | Gap |
|---|---|---|
| Marquee | 1 pattern (ribbons), type-marquee-poster | no marquee piece; no material ones |
| Buttons | buttons-and-controls page; pieces brass-bell, citrus-slice, crystal-key, obsidian-hold, passport-stamp, wax-seal | no text-CTA button family, add-to-cart, copy, split/menu button, async success/fail piece |
| Bento | cards-and-bento pattern | no bento piece; no photographed grid |
| CTA | no dedicated CTA pattern page or piece (file list) | whole category |
| FAQ | details elements in some templates only | pattern + piece |
| Logo wall | none found in pattern assets | pattern + piece |
| Pricing | pattern, price-tag | usage-based piece; plan comparison object |
| Testimonials | pattern | no piece |
| Stats | chart pages, marble-bars, enamel-line | counter/meter piece |
| Comparison | hero-before-after, image reveal | feature comparison |
| Footer | pattern | piece |
| Modal/drawer | used in templates, drawer-nav | dialog/sheet pattern |
| Toast | feedback-states, micro-interactions | undo piece |
| Cookie/announcement/newsletter | no cookie or announcement asset found; newsletter only in personal-blog template | patterns |
| Cursor | pointer-interactions pattern | no piece (low value) |
| Already strong | loaders (7+ pieces), backgrounds (10), title type (8), charts, scroll patterns, forms, AI chat page | do not add more first |

## 4. CSS and browser features, late 2026
Status from the web-features npm package 3.51.0 (WebDX data, https://www.npmjs.com/package/web-features) [read]. "Newly" = Baseline low. Feature explanations: MDN sources at https://github.com/mdn/content [read for corner-shape, animation-timeline, linear(), @property, View Transition API, anchor positioning, scroll-driven animations].

| Feature | Status | Use it for | MDN |
|---|---|---|---|
| Scroll-driven animations | Newly 2026-10-27 (Cr 115, Fx 159, Saf 26) | progress-linked CSS; still give a static base | https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations |
| Scroll-triggered animations | Cr 146 only | enhancement | |
| Same-document view transitions | Newly 2025-10-14 (Fx 144) | filter/re-layout bento | https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API |
| Cross-document view transitions | Newly 2026-12-08 (Fx 162) | multi-page sites | same |
| Element-scoped view transitions | Cr 147 only | enhancement | |
| Anchor positioning | Newly 2026-12-08 (dataset lists Cr 157, Fx 162, Saf 27); very new, keep fallback | tooltips, menus | https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning |
| corner-shape | Limited: Cr 139, Saf 27.3, no Fx | notched tickets, squircles | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/corner-shape |
| border-shape | Cr 147 only | enhancement | |
| @property | Newly 2024-07 | animate light angle, gradients | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@property |
| linear() | Widely | springs without JS | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/linear |
| popover | Newly 2025-01 | menus, toasts | |
| invoker commands | Newly 2025-12 | open dialog without JS | |
| dialog closedby | Newly 2026-12-14 | light dismiss | |
| interest invokers | Cr 149 only | hover cards | |
| Customizable select | Limited: Cr 135, Saf 27, no Fx | swatch selects, progressive | |
| shape() | Newly 2026-02 | torn/wavy clips that scale | |
| Masks | Widely | grain, wipes | |
| ::details-content | Newly 2025-09 | animated FAQ | |
| interpolate-size | Cr only | use grid 0fr/1fr instead | |
| @starting-style, transition-behavior | Newly 2024-08 | enter/exit | |
| sibling-index() | Newly 2026-08 | stagger | |
| attr() typed | Newly 2026-12-14 | data-driven sizes | |
| if() | Cr 137, Saf 27.3 | skip | |
| text-box trim | Newly 2026-08 | type set exactly in objects | |
| contrast-color() | Newly 2026-04 | theming | |
| Container scroll-state queries, scroll markers, ::scroll-button | Chromium only | enhancement | |
| Grid lanes (masonry) | Safari 27.2 only | skip | |
| WebGPU | not Baseline (Cr, Saf 26; no Fx in data) | keep WebGL fallback | |

## 5. Fresh ideas
"Fresh" means designed from a material's own logic; I did not find these in the lists above, but could not check the blocked sites, so not guaranteed unique. All need: still state, keyboard, reduced motion, real text in HTML. Per the owner's preference (from memory note feedback_photoreal_cinematic_design.md): lead with a few photoreal, warm, lit pieces.

### Marquees (each needs a pause control)
1. Crankie theatre: painted paper scrolls between two wooden rollers to tell a company's history. Two cylinders, roll radii change with progress, canvas strip.
2. Dry-cleaner rail: this season's garments circle a chrome oval track, swinging when it stops (fashion). Photo sprites on a path, pendulum physics.
3. Ski-lift cable: cabins on a sagging cable carry destinations (resort). Catenary path, per-cabin damped swing.
4. Tide line: the sea leaves a new set of found things each wave (coastal brand, field station). Water shader mask over sprite strip.
5. Press web: newsprint runs over steel rollers with today's notices. WebGL ribbon wrapping cylinders.
6. Lazy Susan: tonight's dishes turn on a marble disc seen at table height (restaurant). CSS 3D ring, friction flick.
7. Music-box cylinder: the lineup is stamped on a brass drum, pins pluck a comb as names pass (festival). Canvas cylinder + optional sound.
8. Washing line: studio proofs pegged on twine, gusting in wind (print studio). Verlet line, peg anchors.
9. Passing tram: your message slides across a shop window as a reflection (local shop). Screen-blend strip over photo.
10. Honey dipper ticker: ingredients run along a slowly turning ribbed wood rod (apiary, food). Cylinder texture + drip.
11. Pasta die: one continuous shape extrudes and carries the words (maker brand). Ribbon mesh with growth along path.
12. Rope walk: client names burnt into wooden tags threaded on a rope over pulleys (crafts trade). SVG path + offset-path tags.

### Buttons
1. Proofed dough: finger dimple springs back slowly (bakery order). Displacement on lit height map.
2. Cork: pull and it pops with a puff (wine club join). Sprite + spring, mist particles.
3. Velvet-rope clasp: unhook the brass snap to request an invitation (members). Drag, catenary rope.
4. Suede nap: stroking brushes the label into the pile (upholsterer). Canvas direction map shading.
5. Soap bar: rubbing raises lather, then adds to basket (skincare). Bubble sprites.
6. Carabiner: gate opens and clips the item to your pack loop (outdoor shop). Two-part rotate + drop.
7. Ball-valve lever: quarter turn to go live, gauge needle rises (ops product). Rotating lever, state colour.
8. Ceramic tile bedding into mortar: confirms a sample order (tile showroom). Sink, squeeze-out edge.
9. Frosted ice: warmth of the press clears a hole showing the flavour (gelato pre-order). Frost mask; shares technique with frost-thaw.
10. Drawstring pouch: cinches shut around the item (jeweller checkout). Mesh gather.
11. Tailor's chalk: press draws a chalk stroke under "Book a fitting", smudges on undo. Masked stroke on wool photo.
12. Hand tally clicker: RSVP advances real numbered wheels. Rolling digit drums on steel.

### Bento grids (size must mean something)
1. Type case: compartments sized by how often you use each service, like a printer's case. Grid areas + inner shadows.
2. Tatami: feature mats laid so four corners never meet (architect, spa). Fixed layout generator with rule check.
3. Tool shadow board: tools present or absent show availability (rental, makerspace). Silhouettes + photo objects.
4. Leaded glass: panes of work lit by one moving sun (studio). SVG lead lines, blend-mode light.
5. Boat cutaway: each compartment is a feature, lit when read (ferry, product anatomy). Named grid areas over hull outline.
6. Evening facade: windows are cells, lamps come on as sections are visited (hotel, housing). Photo + light layers.
7. Allotment plan: bed area proportional to harvest share (farm box). Treemap with soil photos.
8. Chocolate tray: moulded cavities hold products at real relative size (gift shop). Lit recesses.
9. Dry-stone wall: irregular stones sized by project budget (builder). Precomputed polygons, clip-path shape().
10. Folded survey map: panels unfold into feature blocks (tour company). 3D rotate hinges.
11. Specimen drawer: pinned items with handwritten tags (museum, collection). Contact shadows + lid glare.
12. Quilt: blocks with stitched seams, one per member or partner (charity). Stitch dashes, fabric textures.

### CTAs (tie each to a true fact)
1. Last place setting: an empty chair's setting waits; booking sets the fork. Hide if not scarce; real data only.
2. Gangway: ramp lowers to the dock as the page ends, "Board the 9:40". Scroll-driven transform, real timetable.
3. Visitors' book: sign your email on the next ruled line. Real input styled on paper photo.
4. Shop door sign turns by real opening hours; CTA changes call vs. leave a note. Time logic, 3D flip.
5. Reply card: tick boxes and post into a letter slot (quote request). Native form, drop animation.
6. Key cabinet: hooks show rooms left; take a key to book. Data-bound hooks.
7. Seed tray: one empty cell is yours on the course; a sprout appears on signup. State swap.
8. Kiln door opens on a finished commission, "Commission yours". Door hinge + heat glow.
9. Please-come-in hanger: flip from "do not disturb" to open the contact form. 3D card on a handle.
10. Queue ticket dispenser: pull your real waiting-list number. Server count, paper feed.
11. Greenhouse vent: scrolling winds it open, air and light enter, "Visit this spring". Scroll timeline.
12. Slack line: drag a mooring rope over a bollard to subscribe to sailing alerts. Rope verlet, button fallback.

## 6. Ranked next 40
D = difficulty (E, M, H).
| # | Category | Job | Material idea | Technique | D |
|---|---|---|---|---|---|
|1|CTA|final ask on any site|visitors' book line|real input over lit photo|E|
|2|CTA|open/closed action|turning door sign|time logic, 3D flip|E|
|3|FAQ|answer doubts|index cards in a wooden box|details + ::details-content|M|
|4|Bento|show services by weight|type case|grid areas, shadows|M|
|5|Button|order/submit|proofed dough|height-map relight|M|
|6|Logo wall|clients, still|letterpress blocks in a tray|CSS grid + emboss|E|
|7|Testimonial|real quotes with source|guest-book pages|page turn, real text|M|
|8|Marquee|season lineup|garment rail|path + pendulum|M|
|9|CTA pattern|teaching page: 5 ask types|-|pattern + reference|E|
|10|CTA|book a slot|key cabinet|data-bound|M|
|11|Button|add to basket|carabiner|SVG + spring|M|
|12|Bento|availability|tool shadow board|silhouettes|E|
|13|Pricing|cost by usage|weighing scale with receipt slip|range input + physics|M|
|14|Comparison|only differences|overlaid tracing sheets|blend modes, range|M|
|15|Stats|one true number|water meter drums|digit drums|M|
|16|Newsletter|signup|letter slot in a painted door|dialog-free form, spring flap|E|
|17|Toast|undo with time left|paper slip under a sand timer|popover|M|
|18|Modal|confirm/detail|sheet lifted from a stack|dialog, invoker commands, @starting-style|E|
|19|Footer|goodbye with facts|shop shutter lowering|scroll timeline|M|
|20|Marquee|history strip|crankie theatre|canvas rollers|H|
|21|Bento|work grid|leaded glass|SVG + light blend|H|
|22|Consent|cookie choice, equal buttons|two jars with real tags|dialog, radio semantics|E|
|23|Announcement|one notice|luggage-style pinned note on cork|popover|E|
|24|Button|confirm order|velvet-rope clasp|drag + keyboard|M|
|25|Marquee|food specials|lazy Susan|CSS 3D ring|M|
|26|CTA|quote request|reply card and post slot|form + drop|M|
|27|Bento|portfolio tiles|specimen drawer|shadows, glare|M|
|28|Proof|press or awards|rosettes on a felt board|photo + swing|E|
|29|Button|copy code|carbon-paper duplicate|clip reveal|M|
|30|CTA|waiting list|queue ticket dispenser|server number|M|
|31|Tabs/menu|product menu|menu boards with slot-in letters|swap, view transitions|M|
|32|Team|people|clocking-in card rack|cards lift, anchor popover|M|
|33|Integrations|what connects|patch of brass plugs and sockets (check against Kokonut patch-cable first)|SVG cables|H|
|34|Marquee|resort lines|ski-lift cable|catenary|H|
|35|Gallery|compare finishes|swatch fan on a rivet|rotate, scroll-snap|M|
|36|Rating|feedback|marbles dropped in a jar|2D physics, radios|M|
|37|Select|choose colour/material|paint chips|customizable select, fallback|E|
|38|404|recover|empty plinth with search|photo scene|E|
|39|Timeline pattern upgrade|milestones|tree rings|SVG, scroll timeline|M|
|40|Page transition|multi-page site|a sheet slid across a desk|cross-document view transitions|E|

Build order advice: 1, 2, 4, 5, 8 first as photographed showcases; they test whether the material approach works before the rest.
