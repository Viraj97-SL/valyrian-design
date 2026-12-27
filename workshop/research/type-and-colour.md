# Type, colour and theme research (checked 2026-12-27)

## How this was checked
- **Opened:** google/fonts repository (OFL.txt and METADATA.pb of 2,025 `ofl/` directories), the GitHub font repositories linked below, npm registry, design.md, design-tokens, shadcn, tweakcn, Radix Themes, Tailwind docs source, APCA, anthropics/skills, avoid-ai-design, impeccable.
- **Blocked by this session's network:** velvetyne.fr, uncut.wtf, collletttivo.it, typewolf.com, muz.li, sitepeel.dev, dezeen.com, wgsn.com (WebFetch); theleagueofmoveabletype.com, indestructibletype.com, tunera.xyz, fonts.bunny.net, open-foundry.com, fontsource.org (curl). Anything about them is marked **[extract]**: a WebSearch summary, not a page I opened.
- **Not covered:** Tunera, Open Foundry, Uncut.wtf, Bunny Fonts catalogues. Fontsource and Bunny redistribute fonts; they are not foundries. I confirmed Fontsource packages on npm for many Google families (`npm view @fontsource/<name>`).
- "Judgement" means my own design opinion, with no source.

## What we already have, and the gaps
- 57 families, 40 systems, 40 own themes + dark companions, 61 open themes, 60 palettes, a current cliché list, a trends chapter, OKLCH and contrast teaching. None of that is repeated here.
- None of the 57 bundled OFL files declares a Reserved Font Name (scripted check of `fonts/*-OFL.txt`).
- Gaps: no blackletter, pixel, slab of real character, true rounded or wide family bundled (judgement from the file list); themes.css has no oklch() values; no DTCG, Tailwind `@theme` or shadcn export of the themes (no `tokens.json`/`$value` in the library). `design-direction/assets/DESIGN.md` already follows the Google `alpha` format.

## 1. Typefaces not bundled

### Reserved Font Name warnings
An RFN means a modified copy, including a subset, should not keep the name. **Do not bundle-and-subset these:**
- Zalando Sans family ([OFL](https://github.com/google/fonts/blob/main/ofl/zalandosans/OFL.txt)); Mona Sans and Hubot Sans ([LICENSE](https://github.com/github/mona-sans/blob/main/LICENSE)); Monaspace ([LICENSE](https://github.com/githubnext/monaspace/blob/main/LICENSE)); Cascadia, Intel One Mono, IBM Plex, Tirra, Kedebideri (Google OFL.txt)
- Sporting Grotesque ([LICENSE](https://github.com/velvetyne/Sporting-Grotesque/blob/master/LICENSE.txt)); Aspekta ([LICENSE](https://github.com/ivodolenc/aspekta/blob/main/LICENSE.txt)); mononoki ([LICENSE](https://github.com/madmalik/mononoki)); Jones* and Miedinger* (name table of the OTFs in indestructible-type repos)
- **The League's original repos**: Ostrich Sans, Fanwood, Linden Hill, Junction, Blackout, Knewave, Chunk, Sniglet, Prociono, League Script all declare an RFN in `Open Font License.markdown` (e.g. [ostrich-sans](https://github.com/theleagueof/ostrich-sans)). A Google Fonts copy of the same name may carry a different OFL header (Sniglet's does not), so take the file and licence from one place.
- Older Google families: UnifrakturMaguntia, UnifrakturCook, Pirata One, Quicksand, Comfortaa, Bitter, Arvo, Varela Round, Monoton, Lexend, Encode Sans, Source Code Pro, Kaushan Script, Sacramento, Mr Dafoe, Lilita One, Delius, New Rocker.
- Also: Departure Mono's repo code is MIT, the font is OFL ([assets/LICENSE](https://github.com/rektdeckard/departure-mono/blob/main/public/assets/LICENSE)). Fontshare fonts are not OFL (not checked here, keep out).

### Google Fonts families (licence = `OFL.txt` in the linked folder; axes and subsets from `METADATA.pb`)
| Role | Family | RFN | Axes | Scripts | Suits (judgement) |
|---|---|---|---|---|---|
| display serif | [Imbue](https://github.com/google/fonts/tree/main/ofl/imbue) | no | opsz 10-100, wght 100-900 | Latin, Latin ext, vietnamese | fashion, magazine covers |
| display serif | [Kalnia](https://github.com/google/fonts/tree/main/ofl/kalnia) | no | wdth 100-125, wght 100-700 | Latin, Latin ext | theatre, confectioner |
| display serif | [Geist Serif](https://github.com/google/fonts/tree/main/ofl/geistserif) | no | ELSH 0-100 | Latin, Latin ext, vietnamese | product launch, studio (use Regular or Square shapes) |
| display serif | [Redaction](https://github.com/google/fonts/tree/main/ofl/redaction) | no | static | Latin, Latin ext | civic, investigative, archive |
| display serif | [Libre Caslon Condensed](https://github.com/google/fonts/tree/main/ofl/librecasloncondensed) | no | wght 400-700 | Latin, Latin ext | newspaper-style culture, menus |
| display serif | [Libertinus Serif Display](https://github.com/google/fonts/tree/main/ofl/libertinusserifdisplay) | no | static | cyrillic, greek, Latin, Latin ext, vietnamese | university press, classical music |
| display serif | [Texturina](https://github.com/google/fonts/tree/main/ofl/texturina) | no | opsz 12-72, wght 100-900 | Latin, Latin ext, vietnamese | heritage food, brewery |
| display sans | [Special Gothic Expanded One](https://github.com/google/fonts/tree/main/ofl/specialgothicexpandedone) | no | static | Latin, Latin ext | sport, campaign |
| display sans | [BBH Bartle](https://github.com/google/fonts/tree/main/ofl/bbhbartle) | no | static | Latin | streetwear, events (Latin only) |
| display sans | [BBH Hegarty](https://github.com/google/fonts/tree/main/ofl/bbhhegarty) | no | static | Latin | editorial campaign (Latin only) |
| display sans | [Mozilla Headline](https://github.com/google/fonts/tree/main/ofl/mozillaheadline) | no | wdth 75-125, wght 200-700 | Latin, Latin ext | software, news |
| display sans | [Stack Sans Notch](https://github.com/google/fonts/tree/main/ofl/stacksansnotch) | no | wght 200-700 | Latin, Latin ext | developer tools |
| display sans | [Stack Sans Headline](https://github.com/google/fonts/tree/main/ofl/stacksansheadline) | no | wght 200-700 | Latin, Latin ext | tech, education |
| display sans | [Science Gothic](https://github.com/google/fonts/tree/main/ofl/sciencegothic) | no | CTRS 0-85, slnt -10-0, wdth 50-200, wght 100-900 | cyrillic, Latin, Latin ext, vietnamese | finance, sci-fi, action |
| display sans | [Boldonse](https://github.com/google/fonts/tree/main/ofl/boldonse) | no | static | Latin, Latin ext | posters, gyms |
| condensed | [Special Gothic Condensed One](https://github.com/google/fonts/tree/main/ofl/specialgothiccondensedone) | no | static | Latin, Latin ext | fight nights, transit |
| condensed | [BBH Bogle](https://github.com/google/fonts/tree/main/ofl/bbhbogle) | no | static | Latin | music, merchandise (Latin only) |
| condensed | [Sofia Sans Extra Condensed](https://github.com/google/fonts/tree/main/ofl/sofiasansextracondensed) | no | wght 1-1000 | cyrillic, greek, Latin, Latin ext | sport tables, timetables |
| condensed | [Alumni Sans](https://github.com/google/fonts/tree/main/ofl/alumnisans) | no | wght 100-900 | cyrillic, Latin, Latin ext, vietnamese | university, team sport |
| condensed | [Phudu](https://github.com/google/fonts/tree/main/ofl/phudu) | no | wght 300-900 | Latin, Latin ext, vietnamese | night market, youth |
| wide | [Strichpunkt Sans](https://github.com/google/fonts/tree/main/ofl/strichpunktsans) | no | wdth 100-200, wght 400-900 | Latin, Latin ext | architecture, car |
| wide | [Tourney](https://github.com/google/fonts/tree/main/ofl/tourney) | no | wdth 75-125, wght 100-900 | Latin, Latin ext, vietnamese | esports, motorsport |
| wide | [Dela Gothic One](https://github.com/google/fonts/tree/main/ofl/delagothicone) | no | static | cyrillic, greek, japanese, Latin, Latin ext, vietnamese | street food, festival |
| slab | [Zilla Slab](https://github.com/google/fonts/tree/main/ofl/zillaslab) | no | static | Latin, Latin ext | journalism, open-source |
| slab | [Epunda Slab](https://github.com/google/fonts/tree/main/ofl/epundaslab) | no | wght 300-900 | Latin, Latin ext | workshop, hardware |
| slab | [Hepta Slab](https://github.com/google/fonts/tree/main/ofl/heptaslab) | no | wght 1-900 | Latin, Latin ext, vietnamese | poster, market stall |
| slab | [Aleo](https://github.com/google/fonts/tree/main/ofl/aleo) | no | wght 100-900 | Latin, Latin ext, vietnamese | education, charity |
| mono | [Martian Mono](https://github.com/google/fonts/tree/main/ofl/martianmono) | no | wdth 75-112.5, wght 100-800 | cyrillic, Latin, Latin ext | developer, lab |
| mono | [Lilex](https://github.com/google/fonts/tree/main/ofl/lilex) | no | wght 100-700 | cyrillic, greek, Latin, Latin ext, vietnamese | code docs |
| mono | [Atkinson Hyperlegible Mono](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblemono) | no | wght 200-800 | Latin, Latin ext | accessible data |
| mono | [Datatype](https://github.com/google/fonts/tree/main/ofl/datatype) | no | wdth 50-150, wght 100-900 | Latin, Latin ext | inline sparklines and dashboards |
| mono | [Fragment Mono](https://github.com/google/fonts/tree/main/ofl/fragmentmono) | no | static | Latin, Latin ext | galleries, captions |
| mono | [Red Hat Mono](https://github.com/google/fonts/tree/main/ofl/redhatmono) | no | wght 300-700 | Latin, Latin ext | product UI |
| script | [Momo Signature](https://github.com/google/fonts/tree/main/ofl/momosignature) | no | static | Latin, Latin ext, vietnamese | cafe, personal brand |
| script | [Story Script](https://github.com/google/fonts/tree/main/ofl/storyscript) | no | static | Latin, Latin ext, vietnamese | children, stationery |
| script | [Imperial Script](https://github.com/google/fonts/tree/main/ofl/imperialscript) | no | static | Latin, Latin ext, vietnamese | weddings |
| script | [Ballet](https://github.com/google/fonts/tree/main/ofl/ballet) | no | opsz 16-72 | Latin, Latin ext, vietnamese | dance, perfume (large only) |
| script | [Shantell Sans](https://github.com/google/fonts/tree/main/ofl/shantellsans) | no | BNCE -100-100, INFM 0-100, SPAC 0-100, wght 300-800 | cyrillic, Latin, Latin ext, vietnamese | community, comics |
| script | [Kalam](https://github.com/google/fonts/tree/main/ofl/kalam) | no | static | devanagari, Latin, Latin ext | teaching, notes |
| blackletter | [Grenze Gotisch](https://github.com/google/fonts/tree/main/ofl/grenzegotisch) | no | wght 100-900 | Latin, Latin ext, vietnamese | brewery, tattoo, heavy music |
| blackletter | [Manufacturing Consent](https://github.com/google/fonts/tree/main/ofl/manufacturingconsent) | no | static | Latin, Latin ext | parody newspaper, zine |
| blackletter | [Jacquard 24](https://github.com/google/fonts/tree/main/ofl/jacquard24) | no | static | Latin, Latin ext | craft, games (pixel blackletter) |
| pixel | [Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans) | no | wght 400-700 | cyrillic, Latin, Latin ext | games |
| pixel | [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10) | no | static | Latin, Latin ext | sport scoreboards |
| pixel | [Tiny5](https://github.com/google/fonts/tree/main/ofl/tiny5) | no | BLED 0-100, JITT 0-100, ROND 0-100, wdth 50-200, wght 100-900 | armenian, cyrillic, greek, Latin, Latin ext, vietnamese | retro UI |
| pixel | [Handjet](https://github.com/google/fonts/tree/main/ofl/handjet) | no | ELGR 1-2, ELSH 0-16, wght 100-900 | arabic, armenian, cyrillic, greek, hebrew, Latin, Latin ext, vietnamese | signage, events |
| pixel | [Doto](https://github.com/google/fonts/tree/main/ofl/doto) | no | ROND 0-100, wght 100-900 | Latin, Latin ext | dot-matrix readouts |
| rounded | [National Park](https://github.com/google/fonts/tree/main/ofl/nationalpark) | no | wght 200-800 | Latin, Latin ext, vietnamese | parks, outdoor, wayfinding |
| rounded | [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka) | no | wdth 75-125, wght 300-700 | hebrew, Latin, Latin ext | children, pet care |
| rounded | [SN Pro](https://github.com/google/fonts/tree/main/ofl/snpro) | no | wght 200-900 | cyrillic, Latin, Latin ext, vietnamese | notes apps, docs |
| rounded | [Grandstander](https://github.com/google/fonts/tree/main/ofl/grandstander) | no | wght 100-900 | Latin, Latin ext, vietnamese | toys, comics |
| rounded | [Balsamiq Sans](https://github.com/google/fonts/tree/main/ofl/balsamiqsans) | no | static | cyrillic, Latin, Latin ext | wireframes, friendly help |
| text serif | [Castoro](https://github.com/google/fonts/tree/main/ofl/castoro) | no | wght 400-700 | Latin, Latin ext | books, museums |
| text serif | [Piazzolla](https://github.com/google/fonts/tree/main/ofl/piazzolla) | no | opsz 8-30, wght 100-900 | cyrillic, greek, Latin, Latin ext, vietnamese | long reading, news |
| text serif | [Petrona](https://github.com/google/fonts/tree/main/ofl/petrona) | no | wght 100-900 | Latin, Latin ext, vietnamese | food writing |
| text serif | [Brygada 1918](https://github.com/google/fonts/tree/main/ofl/brygada1918) | no | wght 400-700 | cyrillic, greek, Latin, Latin ext, vietnamese | history, culture |
| text serif | [Ancizar Serif](https://github.com/google/fonts/tree/main/ofl/ancizarserif) | no | wght 300-900 | greek, Latin, Latin ext | research |
| text serif | [Libertinus Serif](https://github.com/google/fonts/tree/main/ofl/libertinusserif) | no | static | cyrillic, greek, hebrew, Latin, Latin ext, vietnamese | academic |
| text serif | [Wittgenstein](https://github.com/google/fonts/tree/main/ofl/wittgenstein) | no | wght 400-900 | Latin, Latin ext | essays |
| text serif | [Vollkorn](https://github.com/google/fonts/tree/main/ofl/vollkorn) | no | wght 400-900 | cyrillic, greek, Latin, Latin ext, vietnamese | recipes, guides |
| text sans | [Atkinson Hyperlegible Next](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext) | no | wght 200-800 | Latin, Latin ext | health, public service |
| text sans | [Zalando Sans](https://github.com/google/fonts/tree/main/ofl/zalandosans) | **YES** | wdth 75-125, wght 200-900 | Latin, Latin ext, vietnamese | retail (RFN) |
| text sans | [TikTok Sans](https://github.com/google/fonts/tree/main/ofl/tiktoksans) | no | opsz 12-36, slnt -6-0, wdth 75-150, wght 300-900 | cyrillic, greek, Latin, Latin ext, vietnamese | social, multilingual |
| text sans | [Mozilla Text](https://github.com/google/fonts/tree/main/ofl/mozillatext) | no | wght 200-700 | Latin, Latin ext | docs |
| text sans | [Momo Trust Sans](https://github.com/google/fonts/tree/main/ofl/momotrustsans) | no | wght 200-800 | Latin, Latin ext, vietnamese | fintech |
| text sans | [TASA Orbiter](https://github.com/google/fonts/tree/main/ofl/tasaorbiter) | no | wght 400-800 | Latin, Latin ext | science, space |
| text sans | [Elms Sans](https://github.com/google/fonts/tree/main/ofl/elmssans) | no | wght 100-900 | Latin, Latin ext, vietnamese | education |
| text sans | [Public Sans](https://github.com/google/fonts/tree/main/ofl/publicsans) | no | wght 100-900 | Latin, Latin ext, vietnamese | government |
| text sans | [Pliant](https://github.com/google/fonts/tree/main/ofl/pliant) | no | wdth 100-125, wght 100-900 | cyrillic, greek, Latin, Latin ext | industrial, multi-script |
| text sans | [Savate](https://github.com/google/fonts/tree/main/ofl/savate) | no | wght 200-900 | Latin, Latin ext | culture, craft (reverse contrast) |
| variable play | [Sixtyfour](https://github.com/google/fonts/tree/main/ofl/sixtyfour) | no | BLED 0-100, SCAN -53-100 | Latin, Latin ext | arcade, retro computing |
| variable play | [Nabla](https://github.com/google/fonts/tree/main/ofl/nabla) | no | EDPT 0-200, EHLT 0-24 | Latin, Latin ext, vietnamese | festival (colour font) |
| variable play | [Honk](https://github.com/google/fonts/tree/main/ofl/honk) | no | MORF 0-45, SHLN 0-100 | Latin, Latin ext, vietnamese | party, kids (colour font) |
| variable play | [Climate Crisis](https://github.com/google/fonts/tree/main/ofl/climatecrisis) | no | YEAR 1979-2050 | cyrillic, Latin, Latin ext | environment campaigns |
| variable play | [Recursive](https://github.com/google/fonts/tree/main/ofl/recursive) | no | CASL 0-1, CRSV 0-1, MONO 0-1, slnt -15-0, wght 300-1000 | Latin, Latin ext, vietnamese | code plus copy, one file |
| variable play | [Roboto Flex](https://github.com/google/fonts/tree/main/ofl/robotoflex) | no | GRAD -200-150, XOPQ 27-175, XTRA 323-603, YOPQ 25-135, YTAS 649-854, YTDE -305--98, YTFI 560-788, YTLC 416-570, YTUC 528-760, opsz 8-144, slnt -10-0, wdth 25-151, wght 100-1000 | cyrillic, greek, Latin, Latin ext, vietnamese | tuned data UI (not for headlines: reads as default Roboto) |

Newest of these by `date_added`: Geist Serif 2026-11, Redaction 2026-10, Libre Caslon Condensed 2026-08, Pliant 2026-05, Strichpunkt Sans 2026-04, Datatype 2026-02, Stack Sans 2025-10, BBH and Momo 2025-09, Science Gothic 2025-08, Mozilla 2025-06.
Other 2025-26 additions worth a later look: Bitcount (2025-01), Winky Rough (2025-02), National Park (2025-03), Exile (2025-03), Menbere (2025-04), Alan Sans (2025-09), Geom (2025-11), Sekuya (2025-11), Miranda Sans (2026-02), Saira Stencil (2026-03), Finlandica Headline (2026-04), Scoutie Sans, Nevermind, Valley Sans (2026-07), Asap Sharp (2026-08), Agrave Pro (2026-10), all with no RFN in their OFL.txt.

### Outside Google Fonts (licence file or name table read in the repo; all static)
"Latin, C-Eur" means the cmap held the Polish/Czech/Hungarian test letters. The Velvetyne licence files name no copyright line and no RFN.
| Role | Family | RFN | Axes | Coverage | Suits (judgement) |
|---|---|---|---|---|---|
| display serif | [Mazius Display](https://github.com/collletttivo/mazius-display) | no | static | Latin, C-Eur | art, fashion |
| display serif | [Ortica](https://github.com/collletttivo/ortica) | no | static (Linear + Angular) | Latin, C-Eur | natural wine, botany |
| display serif | [BluuNext](https://github.com/velvetyne/BluuNext) | no | static | Latin (partial C-Eur) | literary, perfume |
| display serif | [Bagnard](https://github.com/sebsan/Bagnard) | no | static | W-Europe (partial) | museum, zine; headlines only |
| display serif | [Cooper* (Indestructible)](https://github.com/indestructible-type/Cooper) | no | static | Latin, C-Eur | diner, 1970s goods |
| display sans | [Messapia](https://github.com/collletttivo/messapia) | no | static | Latin, C-Eur | olive oil, regional food |
| text sans | [Apfel Grotezk](https://github.com/collletttivo/apfel-grotezk) | no | static | Latin, C-Eur | studio sites |
| variable play | [Trickster](https://github.com/velvetyne/Trickster) | no | static | Latin, C-Eur | theatre, carnival |
| display serif | [Format 1452](https://github.com/velvetyne/Format_1452) | no | static | Latin, C-Eur | letterpress, history |
| mono | [Courrrier](https://github.com/velvetyne/courrrier) | no | static | W-Europe only | typewriter zine |
| mono | [Departure Mono](https://github.com/rektdeckard/departure-mono) | no | static | Latin, Cyrillic, Greek | retro terminal, instruments |
| mono | [Commit Mono](https://github.com/eigilnikolajsen/commit-mono) | no | static cuts in repo | Latin, Greek | code, docs |
| mono | [0xProto](https://github.com/0xType/0xProto) | no | static | Latin | code |
| mono | [Server Mono](https://github.com/internet-development/www-server-mono) | no | static | Latin | infrastructure |
| mono | [Drafting* Mono](https://github.com/indestructible-type/Drafting) | no | static | Latin, C-Eur | architecture drawings |

## 2. 25 pairings
All judgement. None uses an RFN family. Sizes are desktop display / body; use `clamp()`. Tracking in em.

| # | Display (weight, size, tracking) | Text (weight, size) | For | Why |
|---|---|---|---|---|
| 1 | Imbue 300, 160px, -0.01 | Castoro 400, 18px | fashion journal | tall thin against broad sturdy |
| 2 | Kalnia 600 wdth 115, 96px, -0.02 | Elms Sans 400, 17px | confectioner | flared contrast, quiet sans |
| 3 | Libre Caslon Condensed 700, 112px, -0.015 | Public Sans 400, 17px | local news | masthead voice, plain facts |
| 4 | Redaction 700, 88px, -0.01 | Atkinson Hyperlegible Next 400, 18px | legal aid | archival grain, maximum legibility |
| 5 | Special Gothic Condensed One 400, 144px, 0 | Special Gothic 400, 17px | fight night | one family, two widths |
| 6 | Special Gothic Expanded One 400, 72px, -0.01 | Brygada 1918 400, 18px | rowing club | wide shout, historic serif |
| 7 | BBH Bogle 400, 160px, 0.005 | Mozilla Text 400, 16px | record label | caps only, clean notes |
| 8 | Mozilla Headline 700 wdth 75, 96px, -0.02 | Mozilla Text 400, 17px | software docs | no reflow across weights ([GF description](https://github.com/google/fonts/tree/main/ofl/mozillaheadline)) |
| 9 | Stack Sans Notch 600, 80px, -0.02 | Stack Sans Text 400, 16px | developer tool | notch detail only at size |
| 10 | Science Gothic 800 wdth 150, 72px, -0.01 | Piazzolla 400, 18px | insurer, finance | engraved-bank look, bookish text |
| 11 | Strichpunkt Sans 800 wdth 200, 80px, -0.02 | Strichpunkt Sans 400 wdth 100, 17px | architect | width gives the hierarchy |
| 12 | Zilla Slab 700, 72px, -0.015 | Zilla Slab 400, 19px | open-source project | slab for both |
| 13 | Epunda Slab 900, 96px, -0.025 | Epunda Sans 400, 17px | hardware shop | made as companions |
| 14 | Hepta Slab 900, 112px, -0.03 | Petrona 400, 18px | market stall | heavy block, soft text |
| 15 | Grenze Gotisch 700, 120px, 0 | Vollkorn 400, 19px | brewery | blackletter nod that stays readable |
| 16 | National Park 800, 80px, 0 | National Park 400, 18px | park authority | drawn from park signage ([GF](https://github.com/google/fonts/tree/main/ofl/nationalpark)) |
| 17 | Momo Signature 400, 96px, 0 | Momo Trust Sans 400, 17px | cafe | one signature line only |
| 18 | Doto 800, 96px, 0.02 | Martian Mono 300 wdth 87, 14px | instrument readout | dots for numbers, mono for labels |
| 19 | Jersey 10 400, 128px, 0.01 | SN Pro 400, 17px | amateur league | scoreboard plus friendly text |
| 20 | Geist Serif 400, 88px, -0.025 | TASA Orbiter 400, 17px | observatory | sharp hairlines, technical sans |
| 21 | Mazius Display 700, 104px, -0.01 | Wittgenstein 400, 18px | gallery | odd italic-like serif, sober text |
| 22 | Ortica 400, 96px, -0.01 | Apfel Grotezk 400, 17px | natural wine | same foundry, plant-like curves |
| 23 | Messapia 700, 96px, -0.02 | Castoro 400, 18px | olive oil | southern signage against humanist serif |
| 24 | Departure Mono 400, 44px (multiples of 11px; check), 0 | Atkinson Hyperlegible Next 400, 17px | maker hardware | pixel titles, real reading text |
| 25 | Texturina 800 opsz 72, 80px, -0.01 | Alumni Sans 500, 20px | heritage distillery | spiky serif, narrow labels |

## 3. What admired sites use, and free faces near in spirit
**Verified brand faces that are free** (their Google Fonts descriptions): Zalando Sans (RFN), TikTok Sans, Mozilla Headline/Text, Cal Sans (cal.com), Stack Sans (Stack Overflow), Momo Trust (MoMo wallet), Vend Sans, TASA (Taiwan Space Agency), Special Gothic (Special Group), Redaction (a MoMA PS1 art project). Source folders under https://github.com/google/fonts/tree/main/ofl/ .

**[extract] only, verify before quoting:**
- Typewolf's most-used lists are led by Apercu, GT America, Futura, Neue Haas Grotesk, with Ogg among serifs ([recommendations](https://www.typewolf.com/recommendations), [sans](https://www.typewolf.com/top-10-sans-serif-fonts), [serif](https://www.typewolf.com/top-10-serif-fonts)). These are multi-year tallies (2013-2026), not a 2026 fashion.
- Recent Typewolf picks: Daylight (Grenette + Styrene), Heart & Soil (Cardinal, Sweet Sans, Baskerville), Board (Kabel, Neue Haas Grotesk) ([feed](https://www.typewolf.com/feed)); entry dates uncertain.
- Of 623 recent two-face designs, 565 used a pair no other entry used ([muz.li](https://muz.li/blog/font-pairings-2026/), which credits Fonts In Use data).
- 2026 identities leaned on bespoke families: Rapha (six), MLB (five), Instagram (Pen, Sans Mono), a new headline serif at Tinder ([It's Nice That](https://www.itsnicethat.com/features/review-of-the-year-2026-top-25-branding-141226), [Instagram](https://www.itsnicethat.com/features/behind-instagrams-first-major-refresh-in-10-years-partnership-130826)).
- Anthropic's site: its own Serif, Sans, Mono ([designmd.cc](https://designmd.cc/benchmarks/anthropic), third party).
- Lando Norris, Awwwards Site of the Year 2025: lime `#CBF902` with dark olive, off-white, grey ([DesignRush](https://www.designrush.com/best-designs/websites/lando-norris-website-design); [Awwwards winners](https://www.awwwards.com/annual-awards/winners)). Typefaces not found.

**Free faces near in spirit (judgement; none is a copy):** Apercu → Elms Sans, Familjen (bundled). GT America → Special Gothic, Libre Franklin. Neue Haas → TASA Orbiter, Liter. Söhne → Public Sans, Mozilla Text. Ogg → Imbue, Kalnia. Caslon/Baskerville → Libre Caslon Condensed. Kabel → Geom (not compared). Styrene → Sofia Sans Extra Condensed or Science Gothic. Cardinal/Grenette → Castoro, Petrona.

## 4. Colour
**Trend evidence [extract]**
- Pantone 2027: Aqua Splash 14-4812, announced 2026-12-01, screen hex `#85CED1`, six palettes of eight ([Dezeen](https://www.dezeen.com/2026/12/01/pantone-colour-of-the-year-2027-aqua-splash/), [NPR](https://www.npr.org/2026/12/01/nx-s1-6060273/pantone-waves-in-aqua-splash-as-color-of-the-year-2027), [hex](https://pantonecolors.net/blog/pantone-color-of-the-year-2027/)). 2026 was Cloud Dancer, a white. Judgement: expect pale aqua heroes to become the next default.
- WGSN x Coloro 2027: Luminous Blue (125-28-38); S/S 27 keys also Energy Orange, Pop Pink, Meadowland Green, Clay; 2026 was Transformative Teal ([WGSN](https://www.wgsn.com/en/wgsn/press/press-releases/wgsn-and-coloro-reveal-colour-year-2027-luminous-blue-and-s-s-27-key)).
- Agency posts agree on tinted neutrals plus one accent at about 10-20% of the screen ([example](https://www.gleamstudio.design/blog-post/color-trends-2026)). Opinion, not measurement. I found no study of admired sites' palettes and no Awwwards colour data beyond per-colour listing pages. **Photographic palettes:** no source found.

**OKLCH and wide gamut.** shadcn theme tokens are written in oklch() ([theming.mdx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/(root)/theming.mdx)); Tailwind v4's default colours are oklch ([colors.mdx](https://github.com/tailwindlabs/tailwindcss.com/blob/main/src/docs/colors.mdx)). Judgement: keep hex as the source of truth, add an oklch column, offer P3 only for accents inside `@media (color-gamut: p3)` (our handbook chapter 17 already says this).

**Dark mode.** Material recommends dark grey `#121212` with lighter surfaces for elevation [extract] ([m2](https://m2.material.io/design/color/dark-theme)). anthropics' skill now names "tinted near-black (#0B0B0B, #111) standing in for black" as template chrome ([SKILL.md](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)). Judgement: give dark grounds a material (jet, sloe, basalt, kelp), at visibly non-black lightness.

**Contrast.** WCAG 2.2 AA stays the requirement: 4.5:1 text, 3:1 large text and UI. The WCAG 3.0 draft of 2026-09-10 leaves the contrast method undetermined [extract] ([W3C](https://www.w3.org/TR/wcag-3.0/)). APCA: `apca-w3` 0.1.9, self-described beta, limited W3 licence with naming conditions and "patent(s) pending" ([README](https://github.com/Myndex/apca-w3), [LICENSE](https://github.com/Myndex/apca-w3/blob/master/LICENSE.md)). Do not vendor its code into our MIT skill without reading that licence; its README's claim of legal equivalence is the author's own and I would not repeat it.

**Colour-blind safe data colours [extract].** Okabe-Ito: `#E69F00 #56B4E9 #009E73 #F0E442 #0072B2 #D55E00 #CC79A7 #000000` ([reference](https://conceptviz.app/blog/okabe-ito-palette-hex-codes-complete-reference)). Tol bright: `#4477AA #EE6677 #228833 #CCBB44 #66CCEE #AA3377 #BBBBBB` ([khroma](https://cran.stat.unipd.it/web/packages/khroma/vignettes/tol.html)). Several fail 3:1 on white, so label marks directly.

**What reads as AI made**
- Purple/indigo to blue gradient with Inter; centred hero; three rounded cards ([avoid-ai-design](https://github.com/funboy322/avoid-ai-design), [impeccable](https://github.com/pbakaus/impeccable)).
- Cream (~`#F4F1EA`) + high-contrast serif + terracotta (~`#D97757`); near-black + one acid-green or vermilion; broadsheet hairlines with zero radius ([anthropics SKILL.md](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md), opened).
- Third wave, per avoid-ai-design (opened): the emerald fallback, "slate, espresso, sand", flat yellow or pink hero blocks, untouched shadcn palettes, muted text below AA. Our `cliches.md` does not list these; add them. So the yellow and pink grounds below need a subject that justifies them.

## 5. Theme systems
| System | State | Support? (judgement) |
|---|---|---|
| shadcn/ui | `npx shadcn create` (Dec 2025) with styles Vega, Nova, Maia, Lyra, Mira ([changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2025-12-shadcn-create.mdx)); config now also lists Luma, Rhea, Sera ([config.ts](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/config.ts)); preset codes and theme/font-only apply (Apr 2026, [changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-04-partial-preset-apply.mdx)). npm 4.24.1 | **Yes, first.** Export our themes to its variable names (`--background --foreground --card --primary --chart-1..5 --radius`), registry-item JSON |
| Tailwind v4 `@theme` | `--color-*`, `--font-*` namespaces; `--color-*: initial` removes defaults; `@theme inline` ([theme.mdx](https://github.com/tailwindlabs/tailwindcss.com/blob/main/src/docs/theme.mdx)). npm 4.3.5 | **Yes.** Generate from `build-themes.mjs` |
| DTCG tokens | First stable version 2025.10 (2025-10-28): Format, Color, Resolver; still newest ([repo](https://github.com/design-tokens/community-group), [TR](https://www.designtokens.org/TR/2025.10/)) | **Yes**, one `tokens.json` per theme; a community group report, not a W3C Recommendation |
| DESIGN.md | `alpha`; Apache-2.0; npm `@google/design.md` 0.5.0 (2026-12-10); `lint`, and `export` to Tailwind v3/v4 and DTCG; has Motion and Voice sections ([spec](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md)) | **Already used.** Cheapest route: emit DESIGN.md per theme and let its exporter make DTCG and `@theme`. Run `lint` in our checks |
| Radix Themes | 3.3.0; props accentColor, grayColor, radius, scaling 90-110%, panelBackground ([theme.props.tsx](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/theme.props.tsx)) | No export. Borrow the gray-matched-to-accent idea and 12-step scales |
| tweakcn | Apache-2.0 editor, 42 presets including "Claude", "Vercel", "Supabase", "Twitter" ([theme-presets.ts](https://github.com/jnsahaj/tweakcn/blob/main/utils/theme-presets.ts)) | Link only; its import takes our shadcn CSS. Avoid brand-named presets |

## 30 new palettes
Ratios computed with the WCAG 2.x formula (script, rounded down). Text and muted text pass 4.5:1 on both ground and surface in all 30. "Fill only" or "large/UI only" limits how the accent may be used **on the ground**; accents were not checked on the surface. Last-but-one column is the label colour for a filled accent. No name repeats our 60 palettes or 40 themes. Machine-readable: `palettes-30.json` beside this file.

| Name | ground | surface | text | muted | accent | accent 2 | text on ground / surface | muted on ground / surface | accent on ground | accent 2 on ground | on-accent | Trade |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Iceland spar | `#EEF2F1` | `#FFFFFF` | `#17211F` | `#4B5B58` | `#B0005C` | `#1F6F8B` | 14.60 / 16.48 | 6.33 / 7.15 | 6.20 (text ok) | 5.02 (text ok) | `#FFFFFF` 6.99 | optician, lab, research studio |
| Verdigris gutter | `#2A655D` | `#20504A` | `#F4FBF7` | `#CDE5DC` | `#F2C14E` | `#FF9E7A` | 6.41 / 8.66 | 5.07 / 6.86 | 4.01 (large/UI only) | 3.34 (large/UI only) | `#000000` 12.51 | roofer, restorer, architect |
| Gamboge resin | `#F2B705` | `#FFD24A` | `#1D1606` | `#4A3A08` | `#1B3FA0` | `#8A1E12` | 9.87 / 12.45 | 6.07 / 7.66 | 5.09 (text ok) | 5.07 (text ok) | `#FFFFFF` 9.27 | print fair, street food |
| Ullapool harbour | `#DCE3E6` | `#F4F7F8` | `#10232F` | `#465C69` | `#C2410C` | `#00707A` | 12.40 / 14.96 | 5.39 / 6.51 | 3.98 (large/UI only) | 4.49 (large/UI only) | `#FFFFFF` 5.17 | ferry line, fishmonger, boatyard |
| Basalt column | `#232426` | `#2F3134` | `#ECEAE6` | `#A9ABAE` | `#FF6B4A` | `#7FC8C2` | 12.92 / 10.85 | 6.74 / 5.66 | 5.51 (text ok) | 8.09 (text ok) | `#000000` 7.45 | photography, recording studio |
| Ochre pit at Roussillon | `#8E3B1F` | `#73301A` | `#FFF1E3` | `#F1CBB0` | `#FFC64D` | `#A8D8C9` | 6.77 / 8.74 | 4.97 / 6.41 | 4.80 (text ok) | 4.76 (text ok) | `#000000` 13.43 | ceramics, earth builder |
| Cyanotype bath | `#0F3D5C` | `#0A2D45` | `#EAF4F8` | `#A9C6D6` | `#F4E285` | `#FF8F70` | 10.20 / 12.74 | 6.36 / 7.96 | 8.71 (text ok) | 5.11 (text ok) | `#000000` 16.06 | archive, science museum |
| Pistachio husk | `#E5E8C8` | `#F6F7E4` | `#262A12` | `#55592F` | `#7A2E4D` | `#2E6B4F` | 11.74 / 13.59 | 5.84 / 6.77 | 7.18 (text ok) | 5.01 (text ok) | `#FFFFFF` 9.03 | bakery, gelato, grocer |
| Carrara offcut | `#E9E9E7` | `#FAFAF9` | `#1A1B1D` | `#55575B` | `#0047C2` | `#8C2F39` | 14.17 / 16.50 | 5.95 / 6.93 | 6.44 (text ok) | 6.69 (text ok) | `#FFFFFF` 7.83 | architect, law, gallery |
| Indigo vat at Kano | `#1E2A5A` | `#16204A` | `#F0EDE4` | `#B4B9D6` | `#E8A33D` | `#6FD1B5` | 11.69 / 13.39 | 7.07 / 8.10 | 6.34 (text ok) | 7.47 (text ok) | `#000000` 9.73 | textile maker, music label |
| Madder root | `#F3E1DF` | `#FCF0EE` | `#35100F` | `#6E3D3B` | `#A11D2F` | `#0F5C63` | 13.50 / 15.28 | 6.95 / 7.86 | 6.09 (text ok) | 6.09 (text ok) | `#FFFFFF` 7.68 | florist, dress studio |
| Larch shingle | `#6B4A34` | `#553A28` | `#FBF3E9` | `#E4CDB8` | `#BFE36B` | `#8FD3F4` | 7.19 / 9.44 | 5.17 / 6.78 | 5.43 (text ok) | 4.81 (text ok) | `#000000` 14.41 | cabin rental, carpentry |
| Atacama salar | `#F4F4F2` | `#FFFFFF` | `#222120` | `#5E5B57` | `#9C3D00` | `#006C67` | 14.59 / 16.07 | 6.13 / 6.75 | 6.18 (text ok) | 5.70 (text ok) | `#FFFFFF` 6.81 | travel, observatory, outdoor gear |
| Murano aventurine | `#0E2B25` | `#163A32` | `#EFF5EE` | `#A8C4B8` | `#E2A04A` | `#F08BA9` | 13.63 / 11.25 | 8.09 / 6.67 | 6.72 (text ok) | 6.44 (text ok) | `#000000` 9.36 | perfume, jeweller |
| Signal box enamel | `#B3261E` | `#8F1C16` | `#FFF8F0` | `#FFDAD2` | `#FFD23F` | `#BFE9FF` | 6.20 / 8.49 | 5.04 / 6.91 | 4.52 (text ok) | 5.07 (text ok) | `#000000` 14.54 | rail heritage, fire equipment, diner |
| Sloe hedge | `#2A1F2D` | `#38293C` | `#F1E9EF` | `#BBAAB9` | `#C9E265` | `#FF8C66` | 13.24 / 11.37 | 7.17 / 6.16 | 10.92 (text ok) | 6.90 (text ok) | `#000000` 14.54 | distillery, wine bar |
| Cuttlefish ink | `#1B1A17` | `#27251F` | `#EDE6D6` | `#ABA38F` | `#5FC2D9` | `#E9785B` | 13.99 / 12.32 | 6.93 / 6.10 | 8.45 (text ok) | 6.05 (text ok) | `#000000` 10.20 | tattoo studio, seafood restaurant |
| Glacier flour | `#CFE8E6` | `#E8F5F4` | `#0C2B2E` | `#335558` | `#A03318` | `#3A3F9E` | 11.66 / 13.42 | 6.33 / 7.28 | 5.48 (text ok) | 6.85 (text ok) | `#FFFFFF` 7.04 | outdoor, clinic, water utility |
| Mustard seed drill | `#C9A227` | `#DDBB4A` | `#211B05` | `#453A0E` | `#5B1647` | `#0E4A5C` | 7.09 / 9.21 | 4.65 / 6.05 | 5.25 (text ok) | 4.03 (large/UI only) | `#FFFFFF` 12.72 | farm shop, seed merchant |
| Portland stone | `#D9D5CB` | `#ECE9E1` | `#1F2328` | `#4C5258` | `#00604A` | `#A4330F` | 10.78 / 13.02 | 5.39 / 6.51 | 5.16 (text ok) | 4.68 (text ok) | `#FFFFFF` 7.57 | civic, museum, university |
| Tamarillo skin | `#4A0E1C` | `#5E1627` | `#FCEDEA` | `#E0B4B8` | `#FF9B45` | `#9ADBC5` | 13.45 / 11.38 | 8.30 / 7.03 | 7.31 (text ok) | 9.71 (text ok) | `#000000` 10.02 | chef, patisserie |
| Kingfisher bank | `#00637C` | `#004F63` | `#F2FBFD` | `#BFE3EB` | `#FF9F1C` | `#D6F06D` | 6.50 / 8.69 | 5.00 / 6.70 | 3.32 (large/UI only) | 5.37 (text ok) | `#000000` 10.22 | wildlife trust, swimming school |
| Galvanised pail | `#B9C0C4` | `#D3D8DB` | `#15191C` | `#3A4248` | `#8E1B5A` | `#0B4F8A` | 9.59 / 12.30 | 5.55 / 7.11 | 4.64 (text ok) | 4.56 (text ok) | `#FFFFFF` 8.55 | hardware, workshop, logistics |
| Sichuan peppercorn | `#F6D9CF` | `#FDEBE5` | `#2B0F0A` | `#66372D` | `#B3121B` | `#2F5D2A` | 13.39 / 15.47 | 7.32 / 8.46 | 5.21 (text ok) | 5.78 (text ok) | `#FFFFFF` 6.95 | noodle bar, spice trader |
| Whitby jet | `#161513` | `#232120` | `#F3F0EA` | `#B1ACA3` | `#E3C567` | `#8DB7E8` | 16.04 / 14.09 | 8.08 / 7.09 | 10.81 (text ok) | 8.75 (text ok) | `#000000` 12.44 | antiquarian, watchmaker |
| Alpine gentian | `#2438A8` | `#1B2B86` | `#F5F7FF` | `#C9D0F5` | `#FFD84D` | `#FF9DB0` | 8.89 / 11.30 | 6.26 / 7.96 | 6.88 (text ok) | 4.85 (text ok) | `#000000` 15.18 | ski school, sport club |
| Celadon kiln | `#C7DCC7` | `#E2EEE0` | `#142A1E` | `#3C5546` | `#7C2D12` | `#1D4E89` | 10.50 / 12.71 | 5.61 / 6.79 | 6.46 (text ok) | 5.78 (text ok) | `#FFFFFF` 9.37 | tea house, ceramics, spa |
| Orpiment grotto | `#FFE14D` | `#FFF0A0` | `#181400` | `#4D4400` | `#C4001D` | `#14307A` | 14.16 / 16.00 | 7.52 / 8.50 | 4.79 (text ok) | 9.30 (text ok) | `#FFFFFF` 6.24 | festival, record shop |
| Lichen on slate | `#4A5452` | `#394240` | `#F4F6EE` | `#D3DACB` | `#D9E86B` | `#FFB38A` | 7.18 / 9.50 | 5.46 / 7.23 | 5.85 (text ok) | 4.50 (text ok) | `#000000` 15.70 | landscape designer, ecology |
| Sea lavender marsh | `#E6E2F0` | `#F6F4FB` | `#221C33` | `#524A6B` | `#00665A` | `#B0420F` | 12.87 / 15.01 | 6.46 / 7.54 | 5.41 (text ok) | 4.54 (text ok) | `#FFFFFF` 6.88 | bookshop, therapist, garden |

## 12 theme directions
All judgement. Palettes from the table above; fonts from section 1, none with an RFN.

| # | Direction | Palette | Fonts | Corners | Border | Shadow | Texture | Motion |
|---|---|---|---|---|---|---|---|---|
| 1 | Harbour noticeboard | Ullapool harbour | Special Gothic Condensed One / Special Gothic | 0 | 2px solid ink | none | painted-board grain 3% | split-flap row changes, 200ms, steps() |
| 2 | Kiln room | Celadon kiln | Kalnia / Elms Sans | 24px top, 4px bottom (vessel) | none; tonal surfaces | soft, short, green-tinted | glaze crackle on one panel | slow 600ms ease-out, no bounce |
| 3 | Dye works | Indigo vat at Kano | Texturina / Castoro | 2px | 1px stitched dashed | none | woven noise on ground only | colour soaks in by clip-path, once |
| 4 | Signal cabin | Signal box enamel | Science Gothic / Public Sans | 6px | 3px inset enamel rim (two-tone) | hard 0 2px | screw-head details, slight gloss | lever snap, 120ms |
| 5 | Stone archive | Portland stone | Redaction / Atkinson Hyperlegible Next | 0 | 1px, only under headings | none | paper scan on images only | instant; cross-fade 150ms |
| 6 | Night gig | Sloe hedge | BBH Bogle / Mozilla Text | pill buttons, square images | 1.5px accent 2 | none; coloured offset on hover | risograph speckle | marquee with pause button; hard cuts |
| 7 | Trail head | Larch shingle | National Park / National Park | 12px | 2px routed double line | inner shadow (carved) | wood grain at 4% | map line draws on scroll, once |
| 8 | Orpiment press | Orpiment grotto | Hepta Slab / Petrona | 0 | 4px solid ink | hard offset 6px 6px 0 | halftone in images | press-down 80ms |
| 9 | Glacier clinic | Glacier flour | Stack Sans Headline / Stack Sans Text | 16px | none | wide faint blue-green | none; lots of space | 240ms, opacity and 4px only |
| 10 | Antiquarian case | Whitby jet | Geist Serif / Wittgenstein | 2px | 1px gold hairline double | deep, tight (object on velvet) | soft raking light gradient on product photo | slow parallax on one object |
| 11 | Seed merchant | Mustard seed drill | Zilla Slab / Zilla Slab | 4px one corner notched | 2px | none | kraft fibre | packets reorder with view transition |
| 12 | Scoreboard | Kingfisher bank | Jersey 10 / SN Pro | 8px | 2px | none | pixel grid in headers only | number roll, steps(6) |

Each honours `prefers-reduced-motion`; textures sit behind no small text (re-check contrast if they do).

## Suggested order of work (judgement)
1. Export themes to shadcn, `@theme`, DTCG and DESIGN.md. 2. Bundle about 12 no-RFN faces filling the empty roles (Grenze Gotisch, Zilla Slab, Special Gothic pair, National Park, Doto, Jersey 10, Imbue, Redaction, Science Gothic, Mozilla Headline, Martian Mono, Libre Caslon Condensed). 3. Add the new tells to `cliches.md` with the date. 4. Add the palettes after viewing them on real pages; I computed contrast but did not render or look at any of these palettes, pairings or themes.
