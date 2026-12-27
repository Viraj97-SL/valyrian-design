---
name: design-templates
description: Complete example websites and app screens as single HTML files, from navigation to footer, covering portfolios, SaaS, AI and API product pages, agency, luxury hotel, restaurant, architecture, fashion, law, clinic and property sites, museum, music, charity, course, blog and invitation pages, dashboards, analytics and CRM apps, shops, magazine articles, data stories, documentation and events. Use this skill when the user wants a whole page or site quickly, asks for a template or starting point, or needs to see how sections, states and phone layouts fit together.
license: MIT
metadata:
  version: "0.10.0"
---

# Templates

## Whole sites, with pictures

Start here. Each is a complete site built around pictures that look photographed, with one thing a visitor can really do. `references/sites.md` says how to make each one yours, `site.json` holds a prompt for the same quality in another trade, and `scene.py` is the source of its pictures.

<!-- sites:start -->
| Folder in `assets/sites/` | Trade | Idea |
|---|---|---|
| `ai-software` | AI software: contract reading | Every answer comes with its line: the software is shown as real paper, with a brass marker round the sentence each answer came from. |
| `calm-clinic` | Dental practice | The whole visit, with its minutes and prices, is laid out on a tray before you book it. |
| `cold-store-dashboard` | Operations software | The warehouse seen from above is the chart: every room of a photoreal cutaway miniature is lit by its own temperature, and clicking a room makes every chart follow it. |
| `developer-api` | Developer tool: address cleaning and parcel routing (sample) | One request is followed down a miniature sorting machine: a crumpled handwritten label goes in and drops into a numbered pigeon-hole as a clean one. |
| `engineer-portfolio` | Personal portfolio, AI and machine learning engineering | Each project is an instrument on a workbench in morning light, and one of them works: you move the gate on a sorting tray and the errors are counted again from the beads. |
| `furniture-shop` | Furniture shop | Will it fit? Every piece is checked against the visitor's own room and doorway, to scale. |
| `hardware-launch` | Consumer hardware | Everything you can see is a part you can buy, so the page takes the product apart in front of you and prices each piece. |
| `homes-agent` | Estate agency | The floor plan is the navigation: one flat seen with its roof off, and every room is a door you can step through. |
| `independent-watchmaker` | Independent watchmaking | The page is one watch taken apart: each section goes a layer deeper, from the finished face to the balance wheel, then the visitor puts it back together. |
| `learning-machines` | Online course | The lesson is the hero: a neural network built as thirteen brass dials, which the visitor trains from the first screen on. |
| `music-festival` | Music festival | The line-up is the interface: paint over the acts you want, and the page builds your two days, finds the clashes and tells you which path the tide has taken. |
| `night-train` | Rail travel | The night itself is the page: one cabin window runs from dusk to dawn as you scroll, and the berth you choose changes what it shows. |
| `restaurant-table` | Restaurant | One table, seen from above, is laid, filled, eaten from and left with crumbs and candle ends while the light goes from late sun to candlelight. |
| `small-hotel` | Hotel and hospitality | One room, one day: the same window and bed at dawn, midday, late afternoon and by lamp-light, with what a guest could do in each. |
| `small-museum` | Small museum | The whole museum is one lamp: turn it, open it, and read it for a glance, a minute or ten minutes, ending in a ray you can drag through the glass. |
| `strength-studio` | Fitness and wellbeing | The week's timetable is the home page, under one picture you can feel the weight of. |
<!-- sites:end -->

The words, prices and people in them are samples. Render or photograph new pictures for a real client (`design-studio` makes them), because the pictures are what makes them work.

## Flat pages, for structure

Whole pages with their own subject, layout, type and colour. Use the flat pages for structure, states and phone layout, not for looks: they have no photography. Before a client sees one, give it real pictures or a piece, or say plainly that it is a layout draft.

<!-- table:start -->
| File in `assets/` | Use | Guide |
|---|---|---|
| `course-learning.html` | A course page where the visitor does a real lesson before deciding to enrol | `references/culture-templates.md` |
| `property-listing.html` | A listing for one home, holiday let or venue where people need to understand the space before they visit | `references/business-templates.md` |
| `ai-product.html` | Landing page for an AI product where trust matters more than magic, and the visitor should test the limits | `references/marketing-templates.md` |
| `developer-api-product.html` | A developer API's landing page, where the reader should call it and see what the answer means before signing up. | `references/tech-templates.md` |
| `architecture-practice.html` | An architecture, interior or restoration practice whose judgement is easier to see in a before and after than in a photograph | `references/business-templates.md` |
| `editorial-article.html` | A long magazine article where the figures do part of the explaining. | `references/product-and-editorial-templates.md` |
| `clinic-booking.html` | A health, therapy or repair service where people know what is wrong in their own words, not which appointment to choose | `references/business-templates.md` |
| `admin-crm.html` | An admin tool for people and deals, where a small team must see who is waiting, answer them, and keep records right. | `references/tech-templates.md` |
| `charity-campaign.html` | An honest appeal for one job with a known cost, where each gift can be shown as a real part of the thing | `references/culture-templates.md` |
| `portfolio-data-scientist.html` | A data scientist's or analyst's portfolio, where each project should read as question, data, method, result and what failed. | `references/tech-templates.md` |
| `saas-landing.html` | Landing page for developer or business software where the visitor can use the real product in the first screen | `references/marketing-templates.md` |
| `docs-site.html` | Documentation for a library or tool where every example can show what it produces. | `references/product-and-editorial-templates.md` |
| `portfolio-engineer.html` | Portfolio for an AI or software engineer whose best argument is something the visitor can operate | `references/marketing-templates.md` |
| `music-artist.html` | A record, podcast or audio release where people should hear it before they are asked to buy it | `references/culture-templates.md` |
| `museum-exhibition.html` | An exhibition or museum page where the objects can be handled on screen and a timed ticket booked | `references/culture-templates.md` |
| `law-or-finance-firm.html` | A law, accountancy, finance or advisory firm that must look serious and still show, not claim, what its expertise is worth | `references/business-templates.md` |
| `fashion-label.html` | A small fashion or craft label where how the thing is made is the reason to buy it | `references/business-templates.md` |
| `ml-model-card.html` | A machine learning model's public page, where visitors should try it, break it and see how it was measured. | `references/tech-templates.md` |
| `mobile-app-landing.html` | A landing page for a phone app with one clear job, where visitors use the app on the page before they download it. | `references/tech-templates.md` |
| `app-dashboard.html` | An operations or analytics product where one person must find the problem, understand it and act. | `references/product-and-editorial-templates.md` |
| `portfolio-creative.html` | Portfolio for an illustrator, designer or photographer who sells work and takes commissions | `references/marketing-templates.md` |
| `analytics-app.html` | A multi-view analytics product, where a team must see where people leave, ask why, and hand the answer to somebody. | `references/tech-templates.md` |
| `shop-product.html` | A shop page for one considered purchase where size, fit and proof matter more than mood. | `references/product-and-editorial-templates.md` |
| `restaurant.html` | A restaurant, bar or bakery where the time you come changes what you get, and booking is part of choosing | `references/business-templates.md` |
| `data-story.html` | A data story about something that unfolds in time, told with numbers the page works out itself. | `references/product-and-editorial-templates.md` |
| `personal-blog.html` | A personal site led by writing, where old posts stay up and later notes are part of the pleasure | `references/culture-templates.md` |
| `wedding-or-celebration.html` | A wedding or big party where guests need the plan, the practical details and an easy way to reply | `references/culture-templates.md` |
| `event-site.html` | A one-day festival, conference or open day with a programme to browse and tickets to buy. | `references/product-and-editorial-templates.md` |
| `luxury-hotel.html` | Small luxury hotel, retreat or restaurant where one true fact about the place can organise the whole page | `references/marketing-templates.md` |
| `shop-home.html` | A store front where people must see a surface, colour or pattern in a room before choosing it. | `references/product-and-editorial-templates.md` |
| `agency-studio.html` | Studio or agency site where the way you work can also be the way the site works | `references/marketing-templates.md` |
<!-- table:end -->

## Use

1. Read the guide's entry for the template before its HTML. It says what the idea is and why the sections are in that order.
2. Keep the structure and behaviour that fit. Replace the idea, type, colour and all content with the user's own. If a stranger would recognise the template in the result, it needs more change.
3. For real projects, port it to the project's stack as components, and use the tokens from its `DESIGN.md`.
4. For anything important, run `design-direction` first and use a template only for parts.
