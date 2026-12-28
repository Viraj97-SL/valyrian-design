---
name: design-patterns
description: Working, dependency-free page parts to build from, including hero sections, kinetic type and headline reveals, image effects, scrollytelling, stacked cards, horizontal galleries, parallax, Apple-style scroll sequences, canvas and WebGL backgrounds, 3D objects, pointer effects, page transitions, marquees, loaders, micro-interactions, navigation, bento, pricing, forms, date pickers, file upload, chat, kanban, calendars, maps, tables, footers, charts and live dashboards. Phones, keyboards, reduced motion and missing JavaScript are handled. Use this skill when a page needs one of these as a light page part, or when an existing one is janky or breaks on phones. For a photoreal object use design-pieces, for a rendered scroll film use design-cinema, and to judge a page that looks generic use design-review.
license: MIT
compatibility: Plain HTML, CSS and JavaScript that can be adapted to any framework.
metadata:
  version: "0.11.0"
---

# Design patterns

Each page in `assets/` works by itself. The behaviour is finished. The look belongs to its own invented subject, so shipping it unchanged would make a template.

## Guides

| Topic | Guide |
|---|---|
| Openings: 16 types and when each fits | `references/openings.md` |
| Hero sections | `references/heroes.md`, `references/heroes-2.md` |
| Type and image effects | `references/type-and-image-effects.md` |
| Scrollytelling | `references/scrollytelling.md` |
| Other scroll effects | `references/scroll-effects.md` |
| More scroll effects, loaders, micro-interactions, WebGL | `references/scroll-and-motion-2.md` |
| Canvas, 3D and pointer effects | `references/canvas-3d-and-pointer.md` |
| Marquees | `references/marquee.md` |
| Transitions | `references/transitions.md` |
| Components | `references/components.md`, `references/components-2.md` |
| Finished charts, ECharts, charts for AI models | the `design-charts` skill |
| Chat, sources, agent runs and approvals for AI products | the AI pieces in the `design-pieces` skill |
| Emails, slide decks | the `design-email` and `design-decks` skills |
| Simple charts without a library | `references/charts.md` |
| More charts and dashboards | `references/charts-and-dashboards.md`, `references/charts-2.md` |

## Pages

<!-- table:start -->
| Page in `assets/` | Kind | Use |
|---|---|---|
| `hero-letter.html` | Heroes | One person speaks for the work, such as a maker, doctor, founder or neighbour, and the reader should feel written to rather than sold to |
| `hero-portfolio.html` | Heroes | A personal site, studio or freelancer whose skill can be shown in the first ten seconds instead of described |
| `hero-stop-motion.html` | Heroes | A brand with a handmade or patient character, where movement should look touched by hand and must be easy to stop |
| `hero-search-first.html` | Heroes | A directory, catalogue or collection where people arrive with a need in their own words and should get an answer from the first letter |
| `openings.html` | Heroes | Compare a working product, a statement, an index of work and live data as first screens. |
| `hero-editorial.html` | Heroes | A publication, issue, collection or long read where one strong picture and ranked cover lines should pull people inside |
| `hero-video-poster.html` | Heroes | A place, journey or process that is best understood by seeing it move, with a finished still picture first and a pause button always in reach |
| `hero-luxury.html` | Heroes | A rare or costly thing that gains value from being left alone: jewellery, a single edition, a room, an instrument |
| `hero-map.html` | Heroes | A route, site or region where knowing how the places connect is the reason to go |
| `hero-product-stage.html` | Heroes | One physical product whose parts explain why it is good, taken apart and put back together by the reader's own scrolling |
| `hero-before-after.html` | Heroes | A service whose result is a visible change in one place, person or object, seen from exactly the same spot |
| `hero-live-data.html` | Heroes | A subject with a true, computable fact behind it, where the working answer is more convincing than a claim |
| `hero-calendar.html` | Heroes | A place whose offer changes every day, such as a cinema, kitchen, club or course, where the first question is what is on now |
| `hero-split-story.html` | Heroes | Two ideas that explain each other, such as source and product or plan and result, where the overlap itself makes the point |
| `type-kinetic.html` | Type | A short word whose meaning is physical, such as stretch, press, breathe or grow, on a page that can afford one playful moment |
| `type-reveals.html` | Type | One headline on a page deserves an entrance, and the way it enters can say what the words say |
| `type-on-path.html` | Type | A line of words that belongs to a route, a thread, a road or a ride, where following the shape is part of reading it |
| `type-variable-play.html` | Type | Text that appears in two or more scripts or typefaces side by side and must look equally loud, with settings the reader can tune and copy |
| `type-marquee-poster.html` | Type | Three to five short words that are actions, where each word can move the way it means, on a poster-like opening |
| `image-gallery-lightbox.html` | Images | Ten to forty pictures of different shapes that people want to scan first and then study one by one with their captions |
| `image-reveals.html` | Images | A picture holds more than one glance can take in: a before and after, a hidden layer, a small detail, a moment of unveiling |
| `scroll-draw-line.html` | Scroll | A journey, a process or an investigation where the shape of the path is the story, not only its stops |
| `scrollytelling.html` | Scroll | Explain an idea in steps while one graphic stays in place and changes. |
| `scroll-chapters.html` | Scroll | A long read in clearly different parts, where readers want to know where they are and jump between them |
| `scroll-horizontal-gallery.html` | Scroll | A row of things whose sideways order is real: a street, a timeline, a shelf, a set of plates |
| `scroll-parallax-scene.html` | Scroll | One opening picture where depth itself is the message: a place, a journey, a scale from near to far |
| `scroll-reveal-system.html` | Scroll | Decide once, for a whole site, what may appear with movement, how, how often, and what must simply be there |
| `scroll-sequence.html` | Scroll | One object that must be seen from several sides, where each side has something to say |
| `scroll-split-screen.html` | Scroll | Two things that move against each other and depend on each other, with one moment where they line up |
| `scroll-stacked-cards.html` | Scroll | Three to six steps where each one is laid over the last, so covering the old card is part of the meaning |
| `scroll-timeline.html` | Scroll | History where the length of the gaps matters as much as the events, with every century given the same distance |
| `scroll-zoom-through.html` | Scroll | Show that something small explains something large, by travelling through every size in between on one continuous zoom |
| `svg-illustration-motion.html` | Motion | A place or service with a mood of its own, shown as one illustrated scene where every movement belongs to something that really moves |
| `motion-loaders.html` | Motion | Choose a loading indicator by what you really know: a count, an amount, a queue, steps, a rate, or only the time that has passed |
| `motion-micro-interactions.html` | Motion | The small answers a page gives when someone likes, saves, copies, switches, adds, deletes, sorts, counts, rates, confirms, sends or adjusts |
| `marquee.html` | Motion | A moving strip of names that also exist in a normal list, with a real pause button. |
| `canvas-particles-text.html` | Canvas and 3D | Many small things that only mean something together: a community, a petition, a choir, a data set of people |
| `webgl-globe-or-terrain.html` | Canvas and 3D | A place, building or object where the third dimension decides something: sun, view, slope, fit, reach |
| `css-3d-object.html` | Canvas and 3D | A boxy product with something to read on every side: packaging, a book, a card, a device |
| `canvas-generative.html` | Canvas and 3D | When the subject has a real pattern, rule or data set of its own that can draw itself behind the words |
| `webgl-shader-surface.html` | Canvas and 3D | A material whose whole point is how it answers light: fabric, paper, water, metal, paint, when a photograph would freeze the best part |
| `transitions.html` | Interaction | Move from list to detail, filter with reordering, and open a dialog without losing focus. |
| `page-transitions.html` | Interaction | A small site where moving between pages should show how they relate: into a thing, along to the next, across to somewhere else |
| `pointer-interactions.html` | Interaction | When the hand can do something words cannot: look under, catch the light, aim easily, or throw |
| `chat-interface.html` | Components | Question and answer over known documents, where people must be able to check, stop, retry and correct |
| `map-and-list.html` | Components | Choosing a place when distance and position matter: a drawn map and a list that always agree |
| `kanban-board.html` | Components | A small team moving pieces of work through a few real stages, by mouse, finger or keyboard |
| `forms.html` | Components | A form with enough questions to need steps: validation, error summary, saved progress, review and success |
| `combobox-and-multiselect.html` | Components | Finding one or several items in a long list by typing, including by other names, with the choices kept in view |
| `buttons-and-controls.html` | Components | A full set of buttons, switches, radios, checkboxes, sliders, steppers and segmented controls that belong to one product |
| `data-table.html` | Components | Ten to a few hundred rows that people sort, filter, select and act on, at a desk or on a phone |
| `date-and-range-picker.html` | Components | Choosing one night or a stay when some dates are better than others and some are taken |
| `feedback-states.html` | Components | Any screen that loads, saves or deletes: loading, empty, error, offline, success, toast with undo, and dialogs |
| `footers.html` | Components | Choosing what the end of a page is for: help, arrival, credits, a goodbye or opening hours |
| `cards-and-bento.html` | Components | Choosing a card by what people do with it: compare, browse, scan or select, and sizing bento cells by their content |
| `testimonials-and-proof.html` | Components | Showing evidence for a claim: before and after, a full spread of ratings, quotes with their context, a claims ledger and admitted failures |
| `onboarding-flow.html` | Components | First run of a product: a few questions, each with a visible effect, ending in a finished first task |
| `pricing.html` | Components | Plans whose best choice depends on how much someone uses them: ask for the usage, then show every cost on one scale |
| `settings-and-profile.html` | Components | Account pages: a profile with a live preview and an explicit save, and settings that apply at once |
| `navigation.html` | Components | A site with many sections: header with a large menu panel, phone menu, command palette, breadcrumbs and tabs |
| `file-upload.html` | Components | Sending several files: drop, browse or paste, with real progress, reasons for refusals, retry and undo |
| `calendar-planner.html` | Components | Planning a week of appointments where length, gaps and clashes matter: move, stretch, add, edit and undo |
| `charts.html` | Charts | Show a finding with a line, ranked bars or small multiples, with a table behind each. |
| `charts-more.html` | Charts | Picking a chart by its question: slope, dumbbell, histogram, strip, scatter, heatmap, waffle, bullet, single bar, flow and threshold line |
| `dashboard-live.html` | Charts | One person watching something that changes and deciding what to do: live readings, pause, stale data, detail and an action |
| `charts-time-series.html` | Charts | Showing change over time: level, daily pattern, spread, events, forecast and range, all answering to one date |
| `charts-relationships-and-maps.html` | Charts | Showing where, who with, and what it is made of: tile map, network, matrix, treemap, bubbles and small maps |
<!-- table:end -->

## Use

1. Read the guide for the pattern, starting with when not to use it. A still version is often better, and saying so is a good answer.
2. Take the relevant part into the project's stack. Keep the structure, focus handling and media queries, because that is where the hard problems are solved.
3. Restyle it from the project's `DESIGN.md`: type, spacing, shape and motion, not only the colours.
4. Replace all demo content with real content.
5. Check it against the guide's acceptance criteria on a phone width, with reduced motion, and with scripts off.

If the project already uses a suitable library, carry the behaviour over to that. Do not add a second animation or chart library for one effect. One or two effects per page is plenty.
