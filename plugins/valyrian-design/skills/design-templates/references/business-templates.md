# Business templates

Six finished sites for the businesses people build most: a restaurant, an architecture practice, a fashion label, a law or finance firm, a clinic and a home for sale. Each is one HTML file with its styles and script inside. Nothing loads from the network except the shared fonts in `design-library/fonts/`.

## In short

- These subjects have the strongest clichés on the web. Each page here starts from **a true fact about the trade** and lets that fact decide the layout.
- Pick by the visitor's question, not by your industry. A dentist may need the clinic. A wedding venue may need the property page.
- On every page the thing you play with at the top **changes the form at the bottom**. That link is the most useful part to copy.
- Replace in this order: the fact, the drawing, the words, the colours and type. If you start with colours, you will ship a template.
- All names, prices, people and figures are fictional. Remove every one.
- Forms check answers and show errors, waiting, offline and success. They **send nothing**. Search for `TEMPLATE:` to find each place to connect.
- Law, finance and health pages need a professional to approve the words and a lawyer to approve how answers are stored.

| File | The visitor asks | The idea | What they operate | It feeds |
|---|---|---|---|---|
| `restaurant.html` | What will I eat, and when? | The menu cools with the fire | Four stages of a hearth | Menu, seat and booking time |
| `architecture-practice.html` | Will they ruin my building? | Show what was kept | Before, taken away, added, now | The enquiry's first question |
| `fashion-label.html` | Why is it made like this? | A garment is a rectangle of cloth | Cloth that becomes a coat | Size, which is cloth length |
| `law-or-finance-firm.html` | Do I really need a lawyer? | Fight over one sentence | A clause you repair | What to ask on the first call |
| `clinic-booking.html` | Which appointment is mine? | Point to where it hurts | A hand with bones inside | Visit type, price and person |
| `property-listing.html` | What is it like to be there? | Follow the sunlight | Time and month over a plan | The best hour to view |

## Three lessons that run through all six

**1. An idea must change the order or the structure.** Here is a quick test. Cover the headline. Can you still tell what kind of business it is? On the restaurant page the menu columns step downwards, because heat falls. If the steps were only decoration, you could remove them and lose nothing. Here you would lose the meaning.

**2. One colour, one job.** On the property page yellow always means direct sunlight. On the architect's page red always means "we added this". On the law page the wavy pink line means "someone could argue about this". When a colour has one job, people learn it within seconds and you can stop explaining.

**3. Honesty sells better than praise.** Each page has a part that a competitor would be nervous to copy: the job the architects regret, the fourteen-year-old boiler, the cases the lawyers turn away. This is a convention, not a measured result. It works on readers because it is the only part of a sales page they do not expect.

---

## `restaurant.html`

**Obvious page.** A dark photograph of a plate, a thin serif, "Our story", and a PDF menu.

**Idea.** The restaurant has one fire. It is lit at four and dies by midnight, so the cooking follows it from flames to ash. Choosing a time means choosing a supper.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| Headline on a beam, hearth below | Explain the whole concept with one control | The visitor changes the hour and sees different food over the fire |
| The menu, four stepped columns | Answer the main question: food and price | Most visitors came for this, so it is second and it is real text |
| Any hour, drinks, allergies | The facts that decide a group booking | Straight after the food, where people look for them |
| Seats | Let people choose heat or quiet | It is a second choice that only this room has |
| Booking | Turn both choices into a table | The fire and the seat are already filled in |
| Finding it, hours | Practical details | Repeat visitors jump here from the menu |

### What to replace

- `FIRES` in the script: name, start time, colour and sentence for each stage.
- The four `.cook` groups in the drawing, one for each stage.
- `taken()`, which pretends to be a booking system.
- The headline. Its letters stand on the beam, so it needs words without descenders (g, j, p, q, y) and without commas. Otherwise the beam cuts them off.

### Make it yours

- **Find what changes in your kitchen.** A fish restaurant has the day's catch. A bakery has the hour each tray comes out. A bar has the light in the yard. Use that as the control.
- **If nothing changes, do not keep the control.** Put the one dish people come for in the opening, at full size, and let the menu follow in a single column.
- **Change where things stand.** The beam and opening are a hearth. A counter restaurant could run the menu along one long horizontal line with stools beneath it.

---

## `architecture-practice.html`

**Obvious page.** White space, tiny grey text, full-screen photographs and project names without explanation.

**Idea.** In some countries, architects mark alterations by colour: what stays is black, what goes is yellow, what is new is red. The page uses that code for every project, so judgement becomes visible.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| A section drawing across the page | Teach the three colours | You need the code before you can read the work |
| A short belief | Say why they work this way | Only four short paragraphs, because the drawings argue better |
| Three projects, three layouts | Proof | A wide house, a tall hall and a tower get wide, large and narrow layouts |
| Everything, by how much was kept | Compare all the work honestly | The worst result is in the list, last |
| How it goes | Time and money | Fear of cost stops more enquiries than taste does |
| People | Who answers the phone | One drawing, one line each |
| Contact | Ask what is wrong, not what the budget is | The red fills the page: now something new begins |

### What to replace

- The drawings. Each part has a class that says what happens to it: `k` kept, `g` gone, `n` new, `life` for people. The styles do the rest.
- `NOTES`, one sentence for each stage. Keep these. A visitor who cannot tell red from black needs them.
- The percentages. Say how you measured them, for example by floor area.

### Make it yours

- **Change the code if your work is different.** A landscape practice could draw year one, year five and year twenty. An interior designer could show what the client already owned.
- **Change the shape of each project's layout to fit the building.** If all your projects get the same box, the page becomes a gallery again.
- **Have good photographs?** Put them after the drawing, in the "Now" stage. The drawing explains and the photograph rewards.

---

## `fashion-label.html`

**Obvious page.** A model in a doorway, a logo in the centre, "New arrivals", and four identical product cards.

**Idea.** Each garment is cut from one rectangle of cloth with nothing left over. You can take any look off the person and lay it flat. The pieces are real: their areas add up exactly to the area of the cloth.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| "This is a coat" beside a flat cloth | Create a small puzzle, then solve it | The headline is only strange until you press the button |
| Curves leave holes | Explain why this matters | Two drawings are enough |
| Three looks | Desire | Each has its own ground, scale and composition, like pages in a lookbook |
| Shop | Compare and choose | Thumbnails show the cloth, because the size is the length of the cloth |
| Mending | A reason to trust the price | After the price, where doubt appears |
| Shop visit and letter | A next step for people who are not ready | Quiet, at the end |

### How the movement works

One number, `--p`, goes from 0 (cloth) to 1 (garment). Every piece knows where it ends up, so CSS works out all positions between. The number is registered with `@property`, which lets the browser animate it. A slider can set it and a button can play it, with the same code.

```css
@property --p { syntax: "<number>"; inherits: true; initial-value: 1 }
.look { transition: --p 1.5s }
.pc { transform: translate(calc(var(--x) * var(--p) * 1px), calc(var(--y) * var(--p) * 1px))
                 rotate(calc(var(--r) * var(--p) * 1deg)) }
```

### What to replace

- The pieces, if you have a pattern to show. Each needs its flat shape and its end position (`--x`, `--y`, `--r`).
- The cloth patterns, which are four SVG `<pattern>` elements at the top of the body.
- `ITEMS` and the `bag` array. Connect them to your shop's cart.

### Make it yours

- **Most labels do not cut from rectangles.** Ask what your customers never see: the hand stitching, the dye bath, the mill, the first failed sample. Show that thing turning into the product.
- **Use photographs for the looks** if you have them. Keep the varied grounds and scales, and let the drawing appear only for the "how".
- **Drop the wide typeface first.** It is the most recognisable part of this page.

---

## `law-or-finance-firm.html`

**Obvious page.** Navy, a pillar or a handshake, "Trusted advisers since", and practice areas in a grid of icons.

**Idea.** The product of a law firm is a sentence nobody can argue with. So the page opens with a bad one. The visitor presses the vague words, hears both sides and writes better ones, until nothing is left to argue about.

It looks serious because the type is calm, the spacing is even and every claim is specific. The pink is the tape that traditionally ties legal papers in England. It is one line down the whole page, and it opens out into the contact section.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| The clause | Show expertise in one minute | People doubt that they need a lawyer until they see the trap |
| What people say when they ring | Help them recognise themselves | Four sentences in a client's words replace "practice areas" |
| Every page has a second column | Show the product | After the need, before the price |
| Fees | Remove the biggest fear | A number of owners changes the price, so people see their own figure |
| Solicitors | Make it personal | Signatures instead of portraits, because signing is what they do |
| When we are the wrong people | Earn trust and save time | Just before the form, so the right people reach it |
| First call | Ask only what is needed | The form asks for other names first, because a firm must check for conflicts |

### What to replace

- The clause and its four notes. For a finance firm, use a line from a loan offer, a pension letter or a fund's fee table. Pick the sentence your clients misunderstand most often.
- Fees, in the `data-b` (base) and `data-e` (each extra owner) attributes.
- The signatures. Ask real people to sign on paper, scan them, trace them, and check that they are happy to publish a signature. Many should not. Use initials or handwriting of another word if there is any risk of fraud.
- The registered details in the footer. In many countries these are required by law.

### Make it yours

- **Keep the pattern "a real document, marked up".** It suits accountants, insurers, surveyors and grant writers.
- **Change the material.** Tape belongs to English law. An accountant has ledger lines, a notary has a seal, an insurer has a claim form.
- **Do not turn the notes into jokes** if your clients come to you in distress. Keep the two voices and make them plainer.

---

## `clinic-booking.html`

**Obvious page.** Pale blue, a smiling doctor with a tablet, "Book now", and then a list of appointment types nobody understands.

**Idea.** People know where it hurts. They do not know whether they need an "initial assessment" or a "review". So the page starts with a hand, and the answer chooses the visit, the length, the price and the person.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| The hand | Turn a pain into an appointment | It asks the one question every visitor can answer |
| "Do not book this" | Send emergencies elsewhere | Always visible before booking, never hidden in a footer |
| Booking in three steps | One subject at a time | A card keeps every answer in view, so nobody has to remember |
| Forty minutes, to scale | Calm nerves | People fear not knowing what will happen |
| The people | Who will touch you | Their hands, not their faces |
| Prices | No surprises | After the value is clear |
| Built for one hand | Access details | Written for the actual patients |

### The safety check

The first step asks about warning signs. If any box is ticked, the page shows clear advice and **the way forward disappears**. Pressing Enter does not get past it either. If you adapt this page, ask a clinician which questions belong there and what each answer should do. Do not invent them.

### What to replace

- `SPOTS`: the name, the question, the explanation, who to see, minutes and price.
- The zones on the drawing. Each choice has a visible zone and a larger invisible one for fingers. The radio buttons are the real control, so the page works without the drawing.
- `WORKS` and `free()`, which pretend to be the diary.

### Make it yours

- **Swap the hand for your own map.** Teeth, a foot, a back, a dog. It also suits repairs: a bicycle, a boiler, a phone.
- **If the body part is private or upsetting,** use words and simple shapes instead of a drawing.
- **Say what is common, never what someone has.** "This joint takes the load when you pinch" is information. "You have arthritis" is a diagnosis.

---

## `property-listing.html`

**Obvious page.** Twenty wide-angle photographs, "stunning", a tiny floor plan at the bottom and an agent's portrait.

**Idea.** What you cannot see in a listing is light. The plan is the opening, and the visitor moves the sun across it. The patches are calculated from the size and height of each window, so the page can say which hour to visit.

### Sections, in order

| Section | Job | Why here |
|---|---|---|
| The plan with the sun | Show the house as a place in time | Layout and light are the two things photographs hide |
| Seven rooms at one scale | Give each room its size and one honest line | The drawings are live crops of the plan, so they share its light |
| When each room gets the sun | Let people compare | For the reader who thinks in mornings and evenings |
| What we would tell a friend | Good and bad together | Saves wasted visits for both sides |
| Fifteen minutes on foot | The street | Distances drawn to scale, because "close to" means nothing |
| Costs | The yearly truth, not only the price | Before the commitment |
| Viewing | Suggest the right hour | It marks the visits when your room will have sun |

### How the light works

The house is described in metres in two lists, `ROOMS` and `WINDOWS`. For a month and an hour the script finds the height and direction of the sun. It then slides each window's outline along the floor, away from the sun, and cuts the shape at the walls. Parts of the building that stand in the way are tested too. Garden trees, neighbours and clouds are not, and the page says so. Keep that sentence.

### What to replace

- The drawing, `ROOMS`, `WINDOWS`, `BLOCKS` and `OUTLINE`. Change them together, and turn the plan so that north is up.
- `LAT`, the latitude, and `MONTHS`, which also holds the summer time shift. South of the equator the seasons swap, so rename the months.
- The patches in `#sun` and the bars in `#chart` are also written into the HTML, for visitors without scripts. After you change the house, open the page, copy the new contents of both elements and paste them in.
- `taken()`, which pretends to be the diary.
- Every fact about the house. In many places a listing is a legal statement. If you are not sure, leave it out.

### Make it yours

- **Photographs belong here too.** Put one in each room's entry, taken at the hour when the page says the room is lit.
- **If light is not the point, find what is.** A flat above a street may be about sound. A farmhouse may be about distance. A studio may be about ceiling height, and then you should open with a section, not a plan.
- **For a venue or holiday let,** keep the plan and replace the sun with use: dinner for forty, a talk, a dance.

---

## Making sure it no longer looks like the template

Changing the colour and font is not enough. Go through this list and change at least four:

1. **The fact.** Yours, not ours. This one is not optional.
2. **The first screen's shape.** Move the drawing from right to left, top or full width, because your drawing needs it.
3. **The largest thing on the page.** Here it is a headline in five of the six. It could be a number, an object or an empty space.
4. **The order.** Put the question your visitors ask most often second.
5. **The number of sections.** Cut one. A small business rarely needs all seven.
6. **The voice.** These pages are dry and slightly funny. Write down how the owner really speaks and use that.
7. **The closing colour block.** Several of these pages end with a form on a strong colour. If you use two of these templates for related sites, change that part first.

**Worked example.** A dentist asks for the clinic page. The lazy version swaps the hand for a tooth and the green for blue. A better version starts from a fact: many patients are afraid, and they fear the sound more than the pain. The page could open with the length of each sound in a visit, drawn to scale and in silence. The "forty minutes" section moves to the top and becomes the idea. The body map shrinks to one question in the form. It now shares almost nothing with the template except good manners.

## Before you publish

- [ ] No sample name, price, address or phone number is left. The numbers that start 01632 960 are reserved for fiction and reach nobody.
- [ ] The line that says "fictional" is gone, and so is the reason for it.
- [ ] Every `TEMPLATE:` comment has been dealt with.
- [ ] You tested the form four ways: empty, half filled, offline and complete.
- [ ] The interactive part works with a keyboard and on a phone, and the page makes sense with scripts off.
- [ ] A professional has approved every legal, financial or medical sentence.
- [ ] You know where personal answers are stored, for how long, and who can read them.
- [ ] Put a competitor's name at the top. If the page still makes sense, it is not finished.
- [ ] Run the `design-review` skill and look at the screenshots yourself.
