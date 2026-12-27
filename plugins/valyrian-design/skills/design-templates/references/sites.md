# Whole sites

## `ai-software`

**Lineproof** (AI software: contract reading). Every answer comes with its line: the software is shown as real paper, with a brass marker round the sentence each answer came from.

Use it for: The marketing site for a product that answers questions from documents and shows its source: legal, insurance, tenders, policies, research.

Sections: Hero: the stack, one sheet drawn out, the marked line; Try it: pick a question, see the answer, the marked sentence and its photograph, including one it cannot answer; Both sides of every page: daylight comes through the sheet and the schedule on the back shows; How it works; 212 pages, one line; What it will not do; Security questions and answers; Pricing by pages read; Contact form and footer.

To make it yours:

- Replace the sample contract in the JSON block in index.html, then run scene.py again so the printed pages and the on-screen text stay the same.
- Keep one question that cannot be answered, and write its reply honestly.
- Replace every security answer with what is true for your product and be ready to show the evidence.
- Replace the prices, hours and email address, which are all samples.
- Connect the contact form to a real endpoint. It sends nothing as shipped.
- Change the blue surface and brass for your own colour and object, but keep white paper and one marker colour.

## `calm-clinic`

**Sandglass Dental** (Dental practice). The whole visit, with its minutes and prices, is laid out on a tray before you book it.

Use it for: A dentist, physiotherapist or any practice where the visitor is nervous about what happens and what it costs.

Sections: Hero in morning light; First visit: a live tray, a sand timer and a filling price card; Appointment finder and sample diary; Raise a hand: how to stop; Every price, on a card that adds up; Entrance, hours, access and urgent help; Footer.

To make it yours:

- Replace the steps, minutes and prices in visit.js and in the matching words in index.html (the test checks they agree)
- Render or photograph your own tools: one picture at rest and one per step with that thing raised
- Check the urgent numbers. NHS 111 and 999 are United Kingdom numbers and were not checked against an nhs.uk page: confirm them, and the wording, for your country before publishing
- Replace the sample phone number, address, hours, cancelling rule and the sample dentist's words
- Connect the diary to a real booking system
- Add no medical claims or advice without a qualified person signing them off

## `cold-store-dashboard`

**Hoarfrost, a cold store seen from above** (Operations software). The warehouse seen from above is the chart: every room of a photoreal cutaway miniature is lit by its own temperature, and clicking a room makes every chart follow it.

Use it for: A monitoring screen for a place with rooms, zones or machines that someone has to keep within limits.

Sections: A finding in one sentence that follows the clock; Cutaway miniature relit per room, with 48-hour replay and an alarm limit slider; Alarm queue with acknowledge, note and undo, and the chosen room's readings; Heat map of every room by hour, and a beeswarm of readings per room; Temperature line with limit band and annotated events, beside the plant room; Energy against outside temperature, and a Sankey of where it went; Sortable rooms table and a close view of frost; On a phone: model as room picker, one room at a time, the action needed now.

To make it yours:

- Replace sim.js with the client's readings in the same shape, and remove every sample notice only when the figures are real
- Rebuild the building in scene.py, then render model, lights, plant, frost and panel, and run --pack
- Set each room's set point and the margin that raises an alarm with the client, not from this sample
- Connect acknowledge and notes to a server with named users; here they are kept in the browser only
- To rebuild the chart library: npm i echarts@6 esbuild, then esbuild vendor/echarts-entry.js --bundle --minify --format=esm --outfile=vendor/echarts.min.js

## `developer-api`

**Sortwell, a parcel-address API** (Developer tool: address cleaning and parcel routing (sample)). One request is followed down a miniature sorting machine: a crumpled handwritten label goes in and drops into a numbered pigeon-hole as a clean one.

Use it for: A landing page and first docs page for an API, where the visitor can try a request and see what happens at each step.

Sections: Request and machine; Quickstart with curl, JavaScript and Python; Parcel conveyor; Capabilities with live input and output; Latency distribution; Price calculator; 90 day status; Changelog.

To make it yours:

- Replace the made-up directory and parser in sortwell.js with calls to the real API, on a server that holds the key
- Replace every sample price, latency figure and status day with measured data
- Change the label design in site.js and the station names in scene.py to match the product's real steps
- Re-render the machine with scene.py and run --pack so frames.js matches the pictures

## `engineer-portfolio`

**The workbench: an engineer's portfolio** (Personal portfolio, AI and machine learning engineering). Each project is an instrument on a workbench in morning light, and one of them works: you move the gate on a sorting tray and the errors are counted again from the beads.

Use it for: An individual engineer or scientist who wants to be judged on how they reason about systems, not on a list of tools.

Sections: hero bench; bench index; sorting tray with live threshold; case study: classifier; case study: evaluation; case study: retrieval; cost counter; experience; writing; contact; print CV.

To make it yours:

- Step 1. Edit content.js only: person (name, role, line, email, place), projects (title, instrument, five flow stations, the five case study answers), experience, skills, writing and text (headings, captions, picture descriptions). Keep the three project ids sorter, scales and cards: they tie each case study to its picture. Keep the sorter first.
- Step 2. Outside content.js, change your name in the <title>, the meta description and the <noscript> block of index.html.
- Step 3, your own data in the tray. It needs any yes or no classifier. Replace sorter.samples with rows of [score from 0 to 1, truth 1 or 0] from a held-out set, about 50 to 200 rows. If you have more, take a random sample and say so in sorter.intro. Export from pandas: print(df[['score','label']].round(2).to_json(orient='values')). Never publish rows that identify a person or a client.
- Step 3 continued. Set sorter.item, items, positive (red beads, truth 1), negative (cream beads), miss, title, intro, start (0.05 to 0.95), missReasons and alarmReasons. The reasons are shown in turn and are not matched to rows, so delete the sample ones and write general causes you have really seen. Counts, lists and the cheapest gate follow by themselves. Rows with other values are ignored with a console warning.
- Step 4, pictures that must be rendered again. New samples or start: hero and hero_tall (their beads are drawn in). New pictures.counter or counterPlate: counter and hero. New pictures.cardTab, cardTitle, cardLines, cardFoot, tabs or drawerLabel: cards and hero. The tray, beads, gate and balance pictures never need it for a data or text change.
- Step 5, set up once: python3 -m venv .venv && .venv/bin/pip install bpy==5.3.1 pillow (bpy needs the Python version it was built for, 3.13).
- Step 6, render from this folder: .venv/bin/python scene.py --shot hero,hero_tall,cards,counter --out ../raw then .venv/bin/python scene.py --pack ../raw images. Name only the shots you need; --pack updates only the pictures found in ../raw. For engraved numbers like ours, set ENGRAVE to a TTF file; without it Blender's own font is used.
- Step 7. Read the page at 390 and 1440 px and print it. Card lines longer than about 40 characters are shrunk to fit; keep five or fewer. The counter takes five digits. If your name or sentence is long, wide screens put the words above the picture by themselves.
- Remove every 'sample' label only when the content is real and yours to publish.

## `furniture-shop`

**Tallow & Plank** (Furniture shop). Will it fit? Every piece is checked against the visitor's own room and doorway, to scale.

Use it for: A small maker or shop that sells a few large items and loses sales, or gets returns, because people cannot tell whether a piece will fit.

Sections: Hero: the pieces on a floor chalked with a measuring grid; Room planner: room and doorway sizes in cm or inches, drag or keyboard, chalk floor plan and a doorway drawing; Product page with wood and fabric variants; Comparison table; Dimension drawing; Measuring-tape marquee with pause; Bento grid of joint, seam, finish, weight and spare parts; Basket with empty, added and removed states; Footer with visits, delivery and contact.

To make it yours:

- Replace the pieces in scene.py, render them, run python scene.py --shot dims and paste the sizes and outlines into PIECES in fit.js
- Prices, weights, delivery, returns, lead time, addresses and contact details are all samples
- Set the default room and doorway to sizes common where you sell
- Change the wood and fabric lists in scene.py, index.html and app.js together
- Connect the basket to a real checkout; it places no order as it stands

## `hardware-launch`

**Oddwell Seven, a speaker that comes apart** (Consumer hardware). Everything you can see is a part you can buy, so the page takes the product apart in front of you and prices each piece.

Use it for: A launch page for a physical product whose construction is the selling point.

Sections: Hero with four pre-rendered finishes and price; Exploded view pinned over the hero and driven by scroll, with a priced parts ledger; Grille close-up, full bleed; Dial close-up beside its controls; The product on a desk; Parts laid out in the order they come off, with repair steps; Specifications, dimension drawing, box contents, warranty and delivery; Order form with finish, delivery and running total; Footer with sample contacts.

To make it yours:

- Replace the parts list, prices and repair steps with the client's own, checked against the real product
- Rebuild the model in scene.py, then re-render: stills, finishes and both sequences (40 wide frames, 30 upright ones)
- Update the label positions in index.html from the ANCHORS and CELLS lines that scene.py prints
- Change the seamless colour in scene.py and the matching CSS colours together
- Connect the order form to a real shop and remove every sample notice only when the details are real

## `homes-agent`

**Keyfold, a home you walk into by its plan** (Estate agency). The floor plan is the navigation: one flat seen with its roof off, and every room is a door you can step through.

Use it for: A sales or lettings page for one home, or the front page of a small agency that wants each listing to be explored, not just scrolled.

Sections: Roofless model with room picker, three times of day, furnished or empty, and a bed-fit check; Facts grid photographed as objects from the home; Monthly cost calculator with an interest and capital chart and table; Street price comparison; Other homes with filters kept in the URL, no-results state and side-by-side comparison; Newly listed homes as keys on a brass rail, with pause; Viewing booking with taken, chosen, confirmed, moved and cancelled states.

To make it yours:

- Edit ROOMS, WINDOWS and DOORS in scene.py to the real home, move the furniture, and render again: plan, pictures and figures follow
- Replace the sample price, lease, energy rating, noise, broadband and council tax figures with checked ones
- Change the sun positions to the home's latitude and state the month
- Connect the booking form to a real calendar and remove the sample notes
- Replace the invented agency, streets and listings

## `independent-watchmaker`

**Penhallow: one watch, taken apart** (Independent watchmaking). The page is one watch taken apart: each section goes a layer deeper, from the finished face to the balance wheel, then the visitor puts it back together.

Use it for: For a small workshop that sells a configurable, hand-finished product with a waiting list.

Sections: Finished watch; The face; Turn it over (scroll sequence, four layers); The balance; Parts on the cloth; The strap; Put it back together (configurator and place holding); Workshop, hours, buying and aftercare.

To make it yours:

- Replace the watch with your object and write down its layers from outside to inside.
- Change the models in scene.py, then re-render with the same shot names.
- Swap dials, hands and straps for your own three choices; prices and extra months live in data-p and data-w on each radio.
- Set the base price and base lead time in the update function.
- Connect the form to your own booking or email service; the sample sends nothing.
- Replace every price, specification, address and hour. All are sample data.

## `learning-machines`

**Thirteen Dials** (Online course). The lesson is the hero: a neural network built as thirteen brass dials, which the visitor trains from the first screen on.

Use it for: For a course, textbook or explainer where one thing is best understood by watching it work and then taking it apart.

Sections: First screen with the live network; One dial and its loss curve; Every number on show; Six lessons; The first problem; Price and terms; Lesson page: problem, four steps with a figure each, the bench, check it in Python, three questions.

To make it yours:

- Pick the smallest model of your subject in which every number can be shown at once.
- Replace net.js with that model, and keep a test that compares its sums with a second way of working them out.
- Change the board in scene.py, render the same shot names, and write hero-map.js with the --map option.
- Keep one example running through every step of the theory, and test each number printed for it.
- Count how often the experiment fails and say so on the page.
- Replace every price, time, term and lesson title. All are sample data.

## `music-festival`

**Saltmarsh Noise: build your own two days** (Music festival). The line-up is the interface: paint over the acts you want, and the page builds your two days, finds the clashes and tells you which path the tide has taken.

Use it for: A small festival, fringe or weekend event with several stages and a visitor who has to choose.

Sections: Hero; Woven wristband marquee; Line-up poster whose names are buttons; Flags marquee; Planner: stages by time, clashes, walking time, swaps, calendar and link; Map with walking times and tide chart; Ticket states with refund and resale; Painted boards marquee; Notice board of practical information; Footer.

To make it yours:

- Festival name, dates, stages and acts in plan.js; check every act name and remove the sample labels only when the details are real.
- The walking-time table, flood height and tide table in plan.js. The map labels are placed from the positions printed by the map shot.
- Ticket tiers, prices, refund and resale terms. The buttons are samples and send nothing: connect a real ticket seller.
- Calendar times assume British Summer Time. Change the offset for another place or season.
- Re-render the signposts, boards, wristband and hero so that their painted words match. Bump VERSION in sw.js after any change.

## `night-train`

**Lampwick Line: the night sleeper to the sea** (Rail travel). The night itself is the page: one cabin window runs from dusk to dawn as you scroll, and the berth you choose changes what it shows.

Use it for: A sleeper train, night ferry, overnight coach or any journey where the night on board is what is being sold.

Sections: The cabin at dusk; The night, stop by stop; What your fare buys; Choose your window on a carriage plan; Breakfast and arrival; How late we have been; Before you book; Footer.

To make it yours:

- Replace the stops, times and words in logic.js and the matching list in index.html.
- Replace the cabin types, fares, weekend supplement and carriage layout in logic.js.
- Replace the invented taken() function with the booking system's answer, and take prices from the server.
- Replace the arrival record with the operator's own published figures and refund terms.
- Re-render the cabin in scene.py, or photograph it from a locked camera with the window left clear, then set the .win position to match.
- Replace the address, telephone, access facts and cancelling terms with checked ones.

## `restaurant-table`

**Lowember: one table, one evening** (Restaurant). One table, seen from above, is laid, filled, eaten from and left with crumbs and candle ends while the light goes from late sun to candlelight.

Use it for: A neighbourhood restaurant with a seasonal menu and table bookings.

Sections: Hero; One table, one evening; The fire; Seasonal menu with allergens; Pick your table; Hours, address, groups and access; Footer.

To make it yours:

- Name, address, telephone, email and opening hours; remove the sample labels only when the details are real.
- Menu, prices and allergens, checked by whoever runs the kitchen.
- TABLES in index.html and in scene.py must match your room; render the plan again with --shot room.
- Replace the made-up availability with your booking system and confirm on the server.
- Change the four times and captions, and the pictures by editing the states in scene.py.
- Show your own photographs of real food if you have good ones. These renders must not promise a dish you do not serve.

## `small-hotel`

**Ninesill: a nine-room hotel by the sea** (Hotel and hospitality). One room, one day: the same window and bed at dawn, midday, late afternoon and by lamp-light, with what a guest could do in each.

Use it for: A small hotel, guesthouse or retreat where the rooms and the light are the reason to come.

Sections: The day (four hours of one room); Choose a room and dates, with a total; The bedside lamp; Room details; The walls; Breakfast; Getting here, access, arrival and cancelling; Footer.

To make it yours:

- Render or photograph one viewpoint at four hours. Lock the camera so only the light changes.
- Replace the room list, rates, weekend supplement and town tax in the ROOMS and TYPES tables.
- Replace the invented availability function with the real booking system's answer, and take prices and totals from the server.
- Replace the address, telephone, email, access facts, hours and cancellation terms with checked ones.
- Change the four hour colours to match the new pictures, then check text contrast again.

## `small-museum`

**Skerrow Lamp House: one lamp, as long as you like** (Small museum). The whole museum is one lamp: turn it, open it, and read it for a glance, a minute or ten minutes, ending in a ray you can drag through the glass.

Use it for: For a small museum, gallery or visitor attraction built around one exhibit, with timed entry.

Sections: The lamp; Turn it and read it at three depths, with a ray drawing; Close up; Access and floor plan; What is on; Timed tickets; Footer.

To make it yours:

- Replace the lamp with your object and re-render the turning frames from one camera. A step of 5 degrees over one repeat of its symmetry is enough.
- Write the three readings: what is seen at once, how to look, and why it works.
- Replace optics.js with a drawing that explains your object, and test its sums.
- Set opening days, times, prices and capacity in visit.js and connect real availability.
- Redraw the floor plan to scale and replace every access detail with measured ones.
- Replace the name, address, events and hours. All are sample data.

## `strength-studio`

**Plumb Iron: a strength studio run from its timetable** (Fitness and wellbeing). The week's timetable is the home page, under one picture you can feel the weight of.

Use it for: A small gym, strength or movement studio, or any business that sells places in timed classes.

Sections: A loaded bar and the headline; The next seven days, by day and hour, with filters and booking; Classes painted on rolling plates; What it will cost, worked out; A twelve week plan drawn as plate stacks; The iron: pictures and a bar loader; First visit, what to bring and how to cancel; Footer; A bar that names the next beginner class.

To make it yours:

- Replace the class list and the weekly pattern in the C and WEEK tables, and the closed days in CLOSED. Update the noscript week to match.
- Replace the invented places-left figures and the browser-only booking with the real booking system, and take time, price and capacity from the server.
- Replace the four options in PLANS with the real prices and terms.
- Render or photograph the hero with a clear, darker area behind the headline, plus a tall crop with the subject low for phones.
- Replace the address, hours, email and cancellation window with checked ones, and have a qualified coach approve any training words.
