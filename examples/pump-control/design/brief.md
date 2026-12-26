# Design brief

- **Subject:** The main screen a regional water company's night control room uses to watch 40 pumping stations and act on faults.
- **Audience:** Night-shift control engineers. They know every station by name, work 19:00 to 07:00, often alone, and also use a phone away from the desk.
- **One job:** See which station needs action first, how long is left, and start that action.
- **Mode:** product
- **Should feel like:** calm, exact, on the engineer's side at 03:00
- **Should not feel like:** a sales demo of a dashboard, a film-set control room, an alarm list that shouts equally about everything
- **To be remembered:** It tells you how long you have, not only what is broken.

"Premium" is read as care: exact alignment, complete states, plain sentences. It is not a style.

## What only this subject has

1. Duty and standby pumps, and the changeover between them
2. Service reservoirs that must not run low, wet wells that must not run high
3. A rate of rise or fall, so every fault has a time by which it matters
4. The morning demand peak from about 06:00
5. Stations in supply order: a failure is felt downstream
6. The long section, the engineer's drawing of a main against ground level
7. The duty log, written by hand, with a duplicate copy left in the book
8. The handover at 07:00
9. Call-out: a named person, a drive time, a repair time
10. Lock-off tags when someone is working on a pump
11. Telemetry that goes quiet: "no reading" is not "normal"
12. Station names from becks, fens, streets and quays
13. Enamel station plates and grey-green pump hall paint
14. Sodium lamps over compounds at night
15. Rags in sewage pumps, suction pressure, motor temperature

## Real content

| Item | Have it? | Source or owner |
|---|---|---|
| Station names, levels, rates, people | missing | Invented and labelled "Sample data" on each screen. Replace with telemetry |
| Fault story (pump trip, failed changeover) | missing | Invented but arithmetically consistent. Needs a check by an engineer |
| Limits (25% low, 92% high), 6,200 homes | missing | Invented |
| Company name | missing | "Harrowmere Water" is a placeholder |
| Logo, brand colours | missing | None assumed |

## Constraints

- All 40 stations readable without scrolling at 1440 by 900.
- Colour never carries a status alone. WCAG 2.2 AA.
- Starting a pump moves real plant, so it takes two steps.
- Normal is quiet. Emphasis is reserved for the abnormal.

## Assumptions

- The team may start pumps remotely from this screen.
- Projections are straight lines from the current rate. The screens say so.
- Water supply and wastewater share one desk.
- Desk monitor first, phone second. The room has dimmed light, not darkness.

## Open questions

1. Can night engineers start pumps remotely, or do they only call people out?
2. Does the existing SCADA system own alarm acknowledgement? Which alarm priorities does it use?
3. How dark is the room, and is there a wall display?
4. Is there a trustworthy rate of change for each station, and a demand forecast?
