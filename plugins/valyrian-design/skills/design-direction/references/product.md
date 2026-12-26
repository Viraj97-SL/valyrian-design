# Product screens

For tools people use for hours. Memorable is a side effect here. The aim is that a tired person makes the right decision.

## Before drawing

Write down:

- **The decision** the screen supports. "See everything" is not a decision.
- **How much must be visible at once**, and at which window size. "All 40 stations at 1440 by 900 without scrolling" is a design constraint. "Overview" is not.
- **Where it is used.** Lighting, distance from the screen, gloves, noise, time pressure, one screen or three.
- **What the user compares.** Put those things next to each other, in the same units, with aligned figures.

## Open with the place, not the table

People recognise a picture of the real thing faster than a list of names. When the work happens somewhere, draw it: the building, the shelf, the vehicle, the network, the body. Put the problem in its position, in the one strong colour. Then say the finding as a sentence, then the few things to do, in order, as actions people can tick or press.

Rows and charts come after that, for checking. In our first blind vote, a screen built this way was preferred to a denser one led by a chart. One vote is weak evidence, but the reasoning holds: orientation comes before detail.

Skip the picture when location and shape change nothing, as with invoices. Then find the form that fits the thing itself. A pill strip for a pharmacy or a stave for a choir says more than a progress bar.

## Making a tool feel premium

Decoration does not do it. These do:

- the first sentence answers the question the person arrived with
- one strong idea for how the data is drawn, taken from the subject
- a real colour as ground or field, not grey on white by default
- numbers set large enough to read from standing height, aligned and in one unit
- every action visibly changes the screen, at once, and can be undone
- empty, late and broken states written with the same care as the good one

## Let normal be quiet

If every row has a coloured badge, none stands out. Show normal states in plain text and spend colour, size and position on the exceptions. Quiet does not mean grey: the whole screen can still have a colour and a character. Rank problems by how soon someone must act, not by when they arrived. Never rely on colour alone.

## Tell the truth about data

- Show how old a reading is, once its age matters.
- "No signal" is not zero and not the last value. Give unknown its own appearance.
- Mark projections as projections, and state the assumption behind them.
- Say the unit and the limit next to the number.

## Charts inside rows

- Label the row, not the chart. The value, the expected value and the unit sit beside it as text.
- Use one shared scale when people compare sizes. When items differ greatly in size, plot each against its own normal and say so.
- On phones, drop the chart before dropping the number.

## Without scripts

Put the current data in the HTML, rendered on the server or at build time. Scripts then add sorting, filtering and live updates to a page that already reads correctly.

## Actions

- Put the action beside the evidence that justifies it.
- Before a risky action, state what will happen and what has been checked. Ask for confirmation only when it cannot be undone. A dialog on everything teaches people to click through.
- Show the in-between state. Equipment, payments and messages take time.
- **Design the screen after the action.** Update headline, list, chart and history together. A page that still says "Act now" after the user acted is a common fault, and no automated check catches it.
- Leave a record: who, what, when.

## Phones

A phone version of a control screen is often a different job: receive one problem, judge it, act or call someone. Design that job, not a stack of the desktop panels.

## Finding a direction for a tool

Ideas come from how the work is organised. The same data arranged by time, by place, by flow, by urgency or as a written log gives different products. Try arranging it by the thing the user worries about.
