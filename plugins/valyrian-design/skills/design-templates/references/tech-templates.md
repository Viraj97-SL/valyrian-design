# Data, AI, developer and app templates

Six finished pages in `assets/` for people who build with data and code. Each is one HTML file with inline CSS and plain JavaScript, no build step and no dependency. Open it in a browser first, use it for a minute, then read the source.

## In short

- Technical products are usually shown by describing them. These pages **run** them. The visitor draws, asks, presses or answers before reading a claim.
- Pick by the doubt the visitor arrives with. The table below lists it.
- Replace the **idea's subject** first (the chart, the street, the dog), then the words, then colour and type. Changing only the colours leaves the template visible.
- Keep the honest parts: what failed, what it cannot know, what happens when it goes wrong. They earn the trust that the rest of the page spends.
- Every picture is drawn from data in the script. Change the data and the headline, picture, table and text change together.
- All names, prices and results are invented, except the measurements in `ml-model-card.html`, which belong to the small model inside it. If you replace the model, replace every number.
- Fonts load from `../../design-library/fonts/`. Copy the files you use, with their `-OFL.txt` licences, and fix the `url()`.

| File | Idea in one line | The visitor's doubt | Do not use it when |
|---|---|---|---|
| `portfolio-data-scientist.html` | You guess before you are shown | "Can this person think, or only plot?" | Your work is mostly pipelines and nobody would guess the outcome |
| `ml-model-card.html` | A map you draw weather on, read by a real model | "Does it work, and where does it break?" | The model is dangerous to try, or cannot run cheaply |
| `developer-api-product.html` | A street that answers "can I stop here?" | "What will I get back?" | The product is a large platform with no single first call |
| `mobile-app-landing.html` | A dog lies about dinner, two phones know the truth | "Why do I need an app for this?" | The app has ten jobs and no main one |
| `analytics-app.html` | People flow through your own screens, and you see the leak | "Where do we lose them, and what now?" | Users compare hundreds of metrics side by side all day |
| `admin-crm.html` | The people waiting for you stand in a line | "Who have I forgotten?" | A call centre with thousands of records and strict scripts |

## The theory behind all six

Read this before adapting one. It explains choices that look odd at first.

### 1. Show the answer, then the interface

Most product pages begin with a promise ("Understand your users") and most apps begin with a table. Both make the reader do the work. A **finding** is a sentence that says what is true now and why it matters.

| Usual | Finding |
|---|---|
| Funnel conversion: 68.9% | Nearly one in three leaves at "Tune up" |
| Open contacts: 6 | Rosalind has waited 11 days |
| Status: restricted | Not until 18:30 |

To write one, take your most important number and ask three questions. Compared with what? For whom? By when? Then say it aloud to somebody. If they reply "so?", continue.

A finding must be computed, not typed. In these files the heading is built by the same function that draws the picture (`overview()`, `today()`, `draw()`), so it cannot drift away from the data. Write one sentence for each case that can happen, including "nothing is wrong".

### 2. The picture must be able to be wrong

A decorative picture looks the same whatever the data says. A useful one changes. Test yours: make the numbers terrible and look again. If the picture still looks fine, it is decoration.

In `analytics-app` the width of the river is the number of people. In `admin-crm` a person's height comes from the days they have waited. In `developer-api-product` the kerb is coloured by the rule at that minute.

### 3. One state object, one direction

All six use the same small pattern. It is worth learning, because it is also how larger frameworks think.

```
user presses  ->  change the state object  ->  draw everything from it
```

Never change the picture directly from a button. If you do, the headline will be forgotten one day. The cost is that drawing replaces the pressed button, so the keyboard loses its place. That is why you see lines that put focus back after drawing. Keep them.

### 4. Undo is kinder than "Are you sure?"

A question before every action trains people to press yes. Doing it at once and offering **Undo** is faster and safer. `admin-crm` keeps a copy of all data before each change, in `act()`. That is enough for small data. With a server, send the change when the message disappears, or have a real reverse call.

Ask first only when undo is impossible. `analytics-app` asks you to type the product's name before deleting everything.

### 5. States are part of the design

| State | Where to see it |
|---|---|
| Nothing left to do | `admin-crm`: answer all six people |
| Nothing found, with a way out | `admin-crm`: search for "zzz" |
| Not sure | `ml-model-card`: draw a messy symbol. It asks you |
| Input too small | `ml-model-card`: make one dot |
| Refused, with the reason | `developer-api-product`: the four links under the code |
| Empty chart | `analytics-app`, Explore: switch off every line |
| Empty document | `analytics-app`, Report: take the chart out |
| Unsaved changes | `analytics-app`, Settings: edit a name |
| Duplicate | `admin-crm`: add another "Dot Kearney" |
| After the action | `mobile-app-landing`: feed the dog twice |

### 6. It must read without JavaScript

Parts drawn by the script are also saved as plain HTML, in elements marked `data-pre`. Search engines, slow phones and failed scripts get the first state. **If you change the data, these copies are old until you refresh them.** Open the page, copy the new inner HTML of each `data-pre` element back into the file, or render the same functions on your server. In a framework, use its server rendering and delete the attribute.

---

## 1. Data scientist's portfolio: `portfolio-data-scientist.html`

**Idea.** "Guess first. Then look." Half a chart is given, and the visitor draws the rest. Then the truth appears behind the guess. Most people put the peak on the due date, and learn in ten seconds what a data scientist is for: finding the place where a reasonable belief is wrong.

**The obvious page avoided.** A headshot, a row of tool logos, and a grid of dashboard screenshots.

**Order, and why**

1. *The guess.* A demonstration of the skill, on a question anyone understands.
2. *The library.* The same chart again, now explained and adjustable. The visitor already cares about it, because they were wrong about it.
3. *The trees.* A model, told through a decision: one van, 120 trees. The better test score gives the worse result, which is the most useful story in applied work.
4. *The museum.* An answer nobody wanted: "we cannot tell". It takes confidence to publish this, and readers notice.
5. *About, then ask.* The form asks for a question **and a guess**, so the idea carries through to the end.

Every case has the same five parts: question, data, method, result, what failed. The question is the heading. "What failed" is the only part in red handwriting, because it is the part others leave out.

**How it works.** `returns(R)` gives the share of books per day when the reminder goes out on day `R`. The drawing is an array of 35 numbers in the same units, so comparing is one line: the smaller of the two values, added up. The trees use a seeded random generator, which means everybody sees the same 400 trees and the text can quote them.

**Replace**

| What | Where |
|---|---|
| The guessing question | `returns()`, or put your 20 to 40 values in `TRUE` |
| What is said after a guess | `reveal()`. Write the common wrong guess first |
| The cases | Each `<article class="case">`, with its own draw function |
| Labels on the chart | The `notes` group in `pad()` |
| The form | Search for `TEMPLATE:` |

**Choosing a question to guess.** It needs an answer most people get wrong, in a shape they can draw, about something they have seen themselves. "When do parcels arrive?" works. "How did churn evolve by cohort?" does not. Test it on three people. If nobody is surprised, choose another.

**Make it yours.** If your work has no curve, use another guess: put five things in order, place a point on a map, or type one number. Then the page needs another layout, which is good. Change the coral ground and the handwriting together. Red marks what somebody believed and dark teal what was measured, so keep two colours with those two jobs.

**Watch for.** Show client data only with permission, and never a small group that could be recognised. If you simulate data to protect someone, say so next to the chart, as here.

## 2. Model card: `ml-model-card.html`

A **model card** is a short document that says what a machine learning model does, how it was tested and where it should not be used. The idea was proposed in [Model Cards for Model Reporting](https://arxiv.org/abs/1810.03993).

**Idea.** The model reads weather symbols, so the page is a weather map, and the whole map is paper. Draw a cloud on the sea and it becomes a cloud. The model is real: 11,996 numbers, about 12 KB, running in the page.

**The obvious page avoided.** A dark hero with a glowing network, a benchmark table with our row in bold, and limits in small print.

**Order, and why**

1. *Draw.* The claim, tested by the reader on their own hand.
2. *What it was given.* The 18 by 18 squares. When it is wrong, people can now see why.
3. *Five ways to fool it.* Before the good numbers, and at full size. Each failure is computed live, so nobody can quietly improve the wording.
4. *Tests.* The harder test is the headline. The easy one is mentioned second, with the reason.
5. *Use, do not use, training data, facts, code.*

**Two charts worth understanding.** The table of right and wrong readings is a *confusion matrix*: rows are what was drawn, columns are what the model said. Read along a row to see what a thing is mistaken for. The line chart shows *calibration*: when the model says 70%, is it right 70% of the time? A line above the dotted diagonal means it is more often right than it claims. Accuracy tells you how often to trust a model. Calibration tells you **when**.

**How doubt works.** Below `SURE` (60%) the page writes a dotted symbol with a question mark and offers the two best guesses. Choose the limit from your calibration data and from the cost of a mistake, not by taste.

**Replace**

| What | Where |
|---|---|
| The model | The block between the two dashed comments. Provide `read(input)` that returns a list of probabilities |
| Test results | `EVAL`. `M` is the matrix, `bins` is count, share right, mean claimed, `cond` is accuracy under each difficulty |
| The failures | `FOOL`. Find real ones first, then draw them |
| The place the model works in | The SVG map, `GLYPH` and `pins` |

**Finding honest failures.** Take 50 inputs that work and spoil each in one way: turned, cropped, noisy, doubled, from another subject. Measure every kind. Publish the worst five, with what the user can do about each.

**Make it yours.** Put your model in the place where its output will live. A model that reads receipts belongs on a table with receipts. One that finds potholes belongs on a road. For a text model, let people type, and show failures as pairs of question and answer. If the model runs on a server, add waiting, slow and refused states, and a limit on use.

**Watch for.** On touch screens the map takes the finger, so it must not fill the screen, or nobody can scroll past. Say what you did not measure. This page says that it learned from a program's drawings and not from people's.

## 3. API product: `developer-api-product.html`

**Idea.** An API is a question and an answer. So the page is one: "Can I stop here?" "Not until 18:30." The street, the sentence, the request and the JSON all come from one function.

**The obvious page avoided.** A dark hero, a code block with coloured dots, "Built for developers", and three feature cards.

**Order, and why**

1. *Question, answer, street.* The use, understood by someone who does not write code. That person often signs the invoice.
2. *Console.* The same answer as code, editable. Four links show refusals, because error messages are what a developer lives with.
3. *The pole.* Why this is hard, and what each field is for. Signs on the left, fields on the right.
4. *Calls.* All three. Smallness is a feature.
5. *What it cannot know.* In yellow, before the price.
6. *Price, then key.* Price as a sum that people can check in their head.

**How it works.** `SPOTS` holds six places, each with `rule(day, minute, vehicle)`. `ask()` finds the answer, then walks forward in time until it changes, which gives `until`. `send()` reads the typed address, checks it and either draws or refuses.

**Replace**

| What | Where |
|---|---|
| The rules | `SPOTS` and `ask()`. Canned data is best for a public page: it is fast, free and cannot fail during a demo |
| The scene | The SVG, with one hit area per place in `.spot` |
| Code samples | `code()`. Run every sample before you publish |
| Error replies | `send()` and `tries.onclick` |
| Price | `calls-n.oninput`. The slider steps get larger as numbers grow |

**Finding your question.** Finish this sentence in the words of the end user, not the developer: "Before I do the thing, I need to know if…" A weather API: "Do I need a coat?" A payments API: "Did the money arrive?" That is your headline.

**Make it yours.** Draw the place where your question is asked. Keep the headline as question and answer only if your product really gives a short answer. If it returns a list or an image, show that as the largest thing. Change the order of answer and picture if the picture is the product.

**Watch for.** Say clearly that answers on the page are samples. Never put a real key in the page. Keep the error text identical to the real service, since people will search for it.

## 4. App landing page: `mobile-app-landing.html`

**Idea.** "The dog is lying." The dog has eaten and says he has not. The app knows. Because the app is about **sharing** a fact, there are two phones, and pressing one changes the other.

**The obvious page avoided.** One tilted phone with a screenshot on a gradient, two store badges, and three icons.

**Order, and why**

1. *Dog and two phones.* The problem, the product and the joke in one view. The headline changes when the facts do: "The dog has a point." "The dog has won."
2. *Three ways in.* Apps die from effort, so the page shows how little is needed.
3. *Change the question.* The reader finds their own use. This is where "cute" becomes "I need that".
4. *What happens when it goes wrong.* No signal, wrong press, leaving. These are the questions of the careful person in the household.
5. *Price and get it.*

**How it works.** `home` is the household and `phones` holds only which tab each person has open. `screen()` draws both. The dog has three moods, set by one attribute, `data-mood`, and CSS moves the ears, brows and lids.

**The screens are HTML, not pictures.** They stay sharp, can be read aloud, and work with a keyboard. The device is a plain drawn frame, since the shapes and store badges of real companies have their own rules. If you use official badges, follow the store's current guidelines.

**Replace**

| What | Where |
|---|---|
| Screens | `screen()`. Three tabs are plenty |
| Character | The `.dog` SVG. Keep eyes, brows and mouth in separate groups |
| Other questions | `QS` |
| Store links | `data-store` buttons. Search for `TEMPLATE:` |

**Do you need a character?** Only if somebody in your story has a point of view. Here the dog has a motive. A smiling mascot with no motive is decoration. If you have none, give the space to the person, the object, or the second phone.

**Make it yours.** Find the smallest true drama in your product: who wants what, and who does not know? Then ask how many devices tell it. An app for one person needs one phone. A delivery app may need a phone and a door. On small screens one phone fits, so the second becomes a line of text that changes. Keep that solution.

**Watch for.** Show the app doing its real job at its real speed. Humour belongs in the story and not in the error messages. Do not hint at medical safety: the "Tablets" example says what it is not.

## 5. Analytics app: `analytics-app.html`

**Idea.** Teams think in the screens of their own product. So the axis of the main chart is those screens, drawn small, and people run between them like water. The largest leak is red.

**The obvious app avoided.** Four number cards, a gradient area chart, a donut and a table.

**Views, and why there are four**

| Route | The question | Main part |
|---|---|---|
| `#/overview` | What needs attention? | The river, one finding, one next step |
| `#/explore` | Why? | A query written as a sentence |
| `#/report` | How do I tell the others? | A document with charts and one sentence under each |
| `#/settings` | What do our words mean? | Names, time, what is kept, deleting |

The views are steps of one job: notice, ask, tell. Buttons carry the question along, so "Look closer" opens Explore with the right settings already chosen.

**How it works.** `funnel()` gives the people at each screen, and `series()` gives the daily lines. Both read from the same daily values, so the overview and the charts agree. A sentence such as "Android went down, from 74% to 53%" is written by `finding()`, which compares the first and last five days and stays silent when the change is ordinary. Stay silent often. A tool that always finds something is soon ignored.

**Why the query is a sentence.** "Show me *people who finished tuning* *by kind of phone* for the last *28 days*." The blanks are normal select menus, so they work on phones and with a keyboard. It suits three or four choices. Beyond that, add rows under the sentence, and do not make the sentence longer.

**Replace**

| What | Where |
|---|---|
| Data | `daily()`, `installs`, `METRICS`, `GROUPS`. Keep the shape: one value per day, `null` where there is none |
| Product screens | `MINI`: five small SVGs, or cropped images of your screens |
| Causes | `says`. In a real product these come from events. Say "the last thing they did", not "why", unless you asked people |
| Marked event | `DROP`. Load your releases here |

**Make it yours.** Choose the shape that fits how your users move. A shop has a path. A tool that people use daily has a circle, so draw who comes back. A marketplace has two rivers. If you change the shape, the headline and the detail panel can stay. Colours for groups are separate from colours for loss. Keep it that way, or a red line will look like a warning.

**Watch for.** Percentages of small groups jump about. Show the count next to them, and hide findings under a size you decide on. Keep reports honest: `finding()` prints under each chart even when the author's sentence says something else.

## 6. People and deals: `admin-crm.html`

**Idea.** A small piano showroom does not lose sales to competitors. It loses them to silence. So the first screen is not a list of deals but the people waiting for a reply, standing in a line. The longest wait is nearest and tallest.

**The obvious app avoided.** A grey table of contacts, coloured status pills, and a board of identical cards.

**Views, and why**

1. *Today.* One person, their own words, a draft reply and three ways to finish: send, rang, not now. After each, the next person steps up. When the line is empty, the page says so and lets you go.
2. *People.* The complete list, for finding someone. Faces and last words, because that is how people are remembered. Only waiting is yellow.
3. *Pianos.* Deals as the objects that fill the shop. The headline is money that is sold but not yet delivered, because it can still be lost.
4. *Record.* Facts on the left, everything that was said on the right. The edit form replaces the facts and leaves the conversation readable beside it.

**How it works.** All changes go through `act(message, change)`, which stores a copy, applies the change, draws every view and offers Undo. The one exception is what you type before saving. The page asks before you leave with unsaved text.

**Replace**

| What | Where |
|---|---|
| Records | `db`. `wait` is days since they last heard from you, `null` when it is their turn |
| Portraits | `body()` draws from six choices. With real people use photographs they agreed to, or initials. Do not generate faces for real customers |
| The object sold | `piano()`. Two shapes and a colour are enough to recognise each deal |
| Steps of a sale | `STAGES` and `HINT`. Use your team's words |
| Drafts | `draft`. If a model writes them, say so, and never send without a person |

**Make it yours.** Ask what your team forgets, and give that the first screen. A clinic: results nobody has explained. A builder: quotes with no answer. Then ask what they deal in, and draw it. If the thing is abstract, such as a contract, do not draw a contract. Use size and time instead.

**Watch for.** A line works up to about twelve people. With more, show the first eight and "31 more". Dragging is a shortcut, never the only way: each piano also has a menu. Store as little about people as you can, and make "Remove" really remove.

---

## Moving one into a project

1. Take one interactive part at a time. Most of each page is plain HTML.
2. Put the `:root` values into your tokens. Keep their names by job (`--loss`, `--guess`), not by colour.
3. Turn the drawing functions into components that receive data and return markup. They already do this.
4. Replace the state object with your state library only when two people can change the same record.
5. Hash routes (`#/people`) suit a single file. In an app use real addresses, so the server can answer them.
6. Add what a single file cannot show: loading, slow, offline, no permission, and two people editing at once. `../../design-patterns/assets/feedback-states.html` has examples.

## Does it still look like the template?

Answer these before you show it to anyone.

- Cover the logo. Could the page belong to a competitor?
- Is the largest thing on the first screen something only you could show?
- Did you change the order or the proportions, and not only the colours?
- Is every number real, or clearly marked as a sample?
- Did you remove the sections you had nothing to say in?
- Can you finish the main action with the keyboard, on a phone, and with motion reduced?
