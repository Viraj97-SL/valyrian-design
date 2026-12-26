# Directions

**The obvious page we are avoiding:** near-black ground, icon sidebar, four number cards, a map with glowing dots, a cyan area chart, and an alarm table on the right with red, amber and green pills. Inter, with monospace for "technical" values.

**Ideas discarded:** a map (distance matters less than supply order), a wall of 40 gauges (all equal), a radio-style call list (hides the plant).

All three use the same fault, facts and actions, and the same 40 stations. All data is sample data.

## Direction A: Before Morning

- **Idea:** Every fault is a deadline, so the screen is one time axis from last evening to the morning, and the actions sit on it at the time they stop being useful.
- **Bets on:** The rate of change being good enough to project. Time left is the best way to rank faults.
- **Layout:** The time axis spans the full width. The most urgent station gets the tallest lane; the other exceptions get thin ones. The 36 normal stations are a compact index below. On a phone the axis turns and runs down the page.
- **Type:** Archivo only. Its width axis does the work: wide for the deadline, narrow for 40 station names in columns.
- **Colour:** Blue of late dusk, which lightens where morning demand begins, so ground colour means time of day. Sodium-lamp amber marks the one thing to do.
- **Signature moment:** "Start", "Call out by 04:48" and "Low limit 06:16" standing on the same axis as the falling level. Starting the pump bends the line upward.
- **Risk:** A straight-line projection can look more certain than it is.
- **Sample:** samples/a.html

## Direction B: Long Section

- **Idea:** The screen is the engineer's section drawing: 40 stations standing in supply order on their own ground, filled to their real level, so you see who is hit next.
- **Bets on:** Engineers thinking in systems and downstream effects. Supply order being known and mostly linear.
- **Layout:** Five supply lines stacked as stepped terrain on the left, each station a vessel. A fixed working panel on the right shows the pumps and the action. On a phone each line folds to four across.
- **Type:** Sofia Sans Semi Condensed only. Drawn for a city's signs, it stays clear in narrow labels like a station plate.
- **Colour:** Pump-hall grey-green, water in one dark petrol, signal red only for the fault. The start button is ink, since red on a control can read as stop.
- **Signature moment:** The main turns to a broken red line after Thornby Beck, through the two stations that depend on it. It becomes solid when the pump starts.
- **Risk:** Real networks branch and loop. The drawing needs upkeep when the network changes.
- **Sample:** samples/b.html

## Direction C: The Duty Book

- **Idea:** The screen is the shift's log. The open fault is the entry being written, and each action writes its own line for the 07:00 handover.
- **Bets on:** Sentences being faster to trust than symbols at 03:00, and handover being a real pain worth solving.
- **Layout:** Two facing pages. Left, the log with the open entry first. Right, a register of all 40 stations as a sortable table. On a phone the log comes first and the register follows.
- **Type:** Literata for sentences, since it was made for long reading on screens. Hanken Grotesk for figures and controls.
- **Colour:** The pink of a duplicate sheet, with blue-black ink. Buttons are solid ink; red is a margin mark for the open fault.
- **Signature moment:** Pressing "Start Pump 1" adds a dated sentence to the log. Nobody types the handover.
- **Risk:** Weakest when several faults arrive at once, because it reads one at a time.
- **Sample:** samples/c.html

## Recommendation

**A, Before Morning.** It answers the question the engineer has, "how long have I got?", and still shows all 40 stations. B is the safest, since it is closest to the mimic screens engineers know. C is the boldest. A good mix: A's screen with C's self-writing log as the handover view.
