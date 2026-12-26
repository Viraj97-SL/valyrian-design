# 15. Process

## In short

- Order: **brief → references → three directions → a person chooses → visual system → storyboard → one section → critique → the rest → polish.**
- Decide the *idea* before the look. Generate wide, then select hard.
- Three directions must differ in idea, layout and type. Three palettes on one layout is one direction.
- The choice belongs to a person. An agent recommends, then waits, unless it was told to decide.
- Build and review one section before the others. A mistake there costs one edit.
- Critique the rendered page, never the code or the intention. Describe, then interpret, then judge, then suggest.
- Turn each rejection into a written rule with its reason.
- With a spec tool, design comes **before or inside the specify step**. In Kiro and OpenSpec, `design.md` means *technical* design. Keep visual design in `design/` and `DESIGN.md`.
- Prompts need subject, real content, limits and examples of what to avoid. Adjectives alone produce averages.

## The problem

A developer writes a careful specification: twelve requirements, edge cases, tests. An agent builds it. Every test passes. The page has a centred headline, three cards and a gradient.

Nobody did anything wrong. The specification said what the page must *do*. It never said what a visitor should notice first, what the page should feel like, or what this company has that no other has. The agent filled the gap with the most common answer.

"Make it more premium" does not repair this. It asks for a different average.

The missing part is not talent. It is a set of steps between "what" and "how", which designers take and specifications leave out.

## What designers do between "what" and "how"

Agencies describe the middle in similar ways. Viget writes about defining three separate visual directions early, usually as moodboards ([Viget](https://www.viget.com/articles/behind-the-scenes-mood-boards)). The US government's 18F described *style tiles*, small samples of type, colour and controls for each direction, narrowed by feedback ([18F](https://guides.18f.gov/methods/decide/style-tiles)). Figma's guide suggests several concepts and reviews at an early and a middle point ([Figma](https://www.figma.com/resource-library/graphic-design-process/)). We read all three as search extracts.

The shape is the same each time:

```text
 ideas
   ▲        ╱╲
   │      ╱    ╲            ╱╲
   │    ╱        ╲        ╱    ╲
   │  ╱            ╲    ╱        ╲
   │╱                ╲╱            ╲
   └──────────────────────────────────▶ time
    brief  references  choice  versions  finish
           and directions      and critique
    widen      →     narrow → widen → narrow
```

**Why widen first?** The first idea is the easiest one to reach. That is why everybody reaches it. For a language model this is almost a definition: its first answer is the likeliest one. Asking for a second and third idea that *disagree* is the cheapest way to leave the average.

**Why narrow sharply?** Mixing three ideas gives a page with none. A choice also gives later decisions something to follow.

**Why work in rough form?** People protect what took them a long time. A sample made in an hour can be thrown away without regret.

## The steps

### 1. Brief

A brief is one page that makes later arguments short.

| Question | Weak | Useful |
|---|---|---|
| Who, and in what state? | Users | Night engineers, often alone, at 03:00 |
| One job? | See the status | See which station needs action first, and how long is left |
| Should feel like? | Modern, clean | Calm, exact, on the engineer's side |
| Should not feel like? | Boring | A film-set control room |
| Remembered for? | Great design | It tells you how long you have |

Then list fifteen things only this subject has: tools, materials, units, documents, places, habits. This list is where ideas come from, so do not stop at five. The first few are what everyone knows.

Collect **real content** now. A layout made for "Lorem ipsum" breaks when a station is called "Cotter's Bridge" or a paragraph has 90 words. Mark what is missing. Do not invent it.

### 2. References

Choose five to eight, with at least two from outside the web. Write a Take and a Leave for each. [Chapter 13](13-case-studies.md) shows how.

A moodboard has a trap: it can collect *looks* when you needed an *idea*. Jackie Zhang describes moving from chasing references to finding a direction, and then writing down the qualities the idea implied ([case study](https://tympanus.net/codrops/2026/03/20/jackie-zhangs-portfolio-from-chasing-references-to-finding-direction/), read as an extract). Follow that order:

```text
idea → qualities → limits → visuals
"every fault is a deadline" → urgent, exact → one time axis, one accent → …
```

### 3. Directions

A *direction* is an idea with consequences. "Clean and modern" decides nothing. "The screen is one night, drawn as a time axis" decides the layout, the type and the behaviour.

First write down **the obvious page** in full: its palette, font, hero and section order. That is now the one you may not submit by accident. Then turn items from your list into sentences starting "What if the page behaved like…". Write six. Keep three that disagree.

Render all three with the *same* content, so that people compare design and not wording. For a tool, draw the densest real screen with a task in progress. For a site, draw the opening, one content section and one control.

### 4. The choice

Show the three. Say in one sentence what each bets on. Recommend one and say why. Then wait.

Write down the person's words. "A, but it must log like C" is a complete answer and a strong brief for the next step. Write down why the others lost, or they will creep back in.

### 5. Visual system

Turn the choice into tokens with reasons. A *token* is a named value such as `primary`. The name says what it is for. Google's open [DESIGN.md format](https://github.com/google-labs-code/design.md) holds both: values in the header for machines, reasons below for judgement.

Reasons matter, because tokens cannot cover everything. When an agent needs a chart colour that the file does not mention, "amber marks the one thing to do" tells it not to use amber.

### 6. Storyboard

For each section write the purpose, content, layout, phone layout, motion with its still version, and states. End with criteria that can be answered yes or no.

### 7. One section, then the rest

Build the hardest section first. Hardest means densest or strangest, not the hero by habit. Look at it at 320, 390, 900 and 1440 px. Fix the system, not only the section. Then build the others.

### 8. Polish

Polish is a step with time set aside, not something left over. Go through the finish list in [chapter 12](12-premium-and-luxury.md).

## Critique

Critique is a way to find out what a page does to people. It is not a vote on taste, and it is a skill you can learn from a script.

**Four moves, in this order:**

1. **Describe.** Only what is there. "The largest thing is the number in the top right."
2. **Interpret.** What it seems to say. "So time left is the main message."
3. **Judge against the brief.** "That matches the one job."
4. **Suggest.** One change, or a question.

People jump to move 4: "Make the button blue." The reason is then lost, and so is the chance that there is a better fix. If someone gives you a solution, ask, "What did you see that made you want that?"

| Not useful | Useful |
|---|---|
| I don't like the pink | The pink reads as a warning, but the page says all is normal |
| It needs more pop | I looked at the menu before the headline |
| Can we move this up? | I could not find the price without scrolling |
| Looks great! | The section on delivery answered my question before I asked |

**When.** Early, with the directions. In the middle, with the first section. Late, before release. Early critique asks "Is this the right idea?" Late critique asks "Is this right?" Asking the late question early wastes everybody's time on kerning.

**Reviewing your own work.** You see what you meant, not what is there. Leave it overnight, turn the screenshot upside down, or give it to somebody who has not heard your explanation. An agent should pass the screenshots and the brief to a fresh agent without its own opinion attached. If that is not possible, it must write the three weakest things before any praise.

## Worked example: night control for 40 pumping stations

This is the [pump-control example](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/pump-control) in the repository. The company and all data are fictional. An agent took it through the first three gates, and it stops where a person must choose.

**The request**

> Design the main screen for a tool used by night-shift engineers at a regional water company to watch 40 pumping stations and act on faults. It should look premium.

**Brief.** The agent reads "premium" as *care*: exact alignment, complete states, plain sentences. The fifteen things only this subject has include stations in supply order, a rate of rise or fall, the morning demand peak, the duty log and the 07:00 handover. It lists what is missing, which is nearly everything, and marks the data as invented.

**The obvious page.** Near-black, an icon sidebar, four number cards, a map with glowing dots, a cyan area chart, red, amber and green pills.

**Three directions**

| | A. Before Morning | B. Long Section | C. The Duty Book |
|---|---|---|---|
| Idea | Every fault is a deadline | The network as an engineer's section drawing | The screen is the shift's log |
| Arranged by | Time | Supply order | Events written as sentences |
| Type | Archivo, using its width axis | Sofia Sans Semi Condensed | Literata with Hanken Grotesk |
| Ground | Blue of late dusk | Pump-hall green | Pink of a duplicate sheet |
| Bets on | Knowing the rate of change | Known, mostly linear supply order | Sentences being trusted at 03:00 |
| Risk | A projection looks too certain | Real networks branch | Several faults at once |

Notice that these are not styles. Each arranges the *same* 40 stations by a different thing. That is why they look different without effort. Notice also the arithmetic. The level is 41%, the limit 25%, and the fall 4.6 points an hour. 16 / 4.6 is about 3 h 29 min, so 02:47 becomes 06:16. Sample data that adds up lets reviewers judge the design and not trip over the numbers.

**Critique of A.** We opened the sample at 1440 and 390 px and started the pump.

| Describe | Interpret and judge | Suggest |
|---|---|---|
| Largest items: "Thornby Beck reaches its low limit at 06:16" and "3 h 29 min left" | The one job is answered first | Keep |
| "Start Pump 1", "Leave by 04:48" and "Low limit 06:16" stand on the time axis | Actions sit where they stop being useful. This is the idea at work | Keep |
| After starting, the headline, line, rate and list change together | The screen agrees with itself | Keep |
| After starting, "Pump 2 needs repair" still stands at 04:48 | That time came from the old deadline. On a time axis a position is a promise | Move it to "next working day", or off the axis |
| Highfold and Crag End appear among stations that "will not reach a limit" | True, but sample B says their supply has stopped. A hides who is hit downstream | Name them in the main lane |
| Amber colours both the time left and the button | Direction says amber marks the one thing to do | Leave the time in white and size, or change the rule |
| Several supporting facts are 13 px | Possibly too small for a desk monitor at arm's length and beyond | Test in the room. Raise if in doubt |

The critique did not say that it looks great, though much of it is good. It found one false statement, one gap and one broken rule.

**Suppose the lead engineer answers:** "A. That's how I think. But I want C's log, because handover is where we lose things." *(Invented, to show the next steps. No engineer has reviewed these screens.)*

`design/decision.md`:

```markdown
- **Chosen:** A, with C's self-writing log as the handover view
- **Chosen by:** lead night engineer
- **Their words:** "A. That's how I think. But I want C's log…"
- **Rejected, and why:** B, because the network branches in the Town system
  and the drawing would need constant upkeep
```

`DESIGN.md`, using the sample's real values:

```yaml
---
version: alpha
name: Night control
colors:
  surface: "#1c2540"
  on-surface: "#f0f2f8"
  on-surface-muted: "#b3bdd8"
  surface-morning: "#33426b"
  primary: "#ffb547"
  on-primary: "#1f1500"
typography:
  body:
    fontFamily: Archivo
    fontSize: 0.875rem
rounded:
  md: 3px
---
## Colors
- **Surface** is late dusk. It lightens after 05:00, so ground colour means time.
- **Primary** is a sodium lamp. It marks the one thing to do. Never a status, a
  chart series or decoration.
```

Contrast by our calculation: text on the ground 13.5:1, muted 8.1:1, muted on the morning blue 5.3:1, button text on amber 10.3:1.

Storyboard criteria for the first section:

```markdown
- [ ] With one fault, the station, the limit time and the action are visible
      at 390 × 844 without scrolling
- [ ] After the pump starts, no element still refers to the old deadline
- [ ] A station with no signal never shows a current level
- [ ] Every projection states its assumption
- [ ] Without colour, the urgent station is still the first thing found
```

The second line exists only because of the critique. That is what critique is for.

## Fitting design into spec-driven development

*Spec-driven development* means writing and agreeing a specification before an agent writes code. Its files are text, so visual decisions tend to be lost. The cure is to make them files too.

```mermaid
flowchart LR
  B[brief] --> R[references] --> D[three samples] --> P{person chooses}
  P --> V[DESIGN.md] --> S[storyboard]
  S --> SP[spec] --> PL[plan] --> T[tasks]
  T --> O[one section] --> C{critique}
  C -->|fix the system| V
  C -->|good| A[the rest]
```

| Design file | Goes into |
|---|---|
| `design/brief.md` | The "why" of the specification |
| `design/storyboard.md` criteria | Acceptance or success criteria |
| `DESIGN.md` | Constraints in the plan |
| `design/samples/` | A picture of the intention, not code to paste |
| `design/decision.md` | Context for anyone who wants to change it |

### GitHub Spec Kit

The [README](https://github.com/github/spec-kit) gives this flow: constitution, specify, plan, tasks, implement, converge. We read the current [spec](https://github.com/github/spec-kit/blob/main/templates/spec-template.md) and [plan](https://github.com/github/spec-kit/blob/main/templates/plan-template.md) templates in December 2026. They cover user stories, edge cases, requirements, success criteria and technical context. There is no section for visual direction.

Run the design steps before `/speckit-specify`, then say so:

```text
/speckit-specify Build the night control screen described in design/brief.md.
Follow design/storyboard.md. Copy its acceptance criteria into Success Criteria.
Visual identity is fixed by DESIGN.md.

/speckit-plan Treat DESIGN.md tokens as constraints. Do not add colours or fonts.

/speckit-tasks The first interface task builds only the fault lane and reviews it
in a browser at 390, 900 and 1440 px. Later interface tasks depend on it.
```

One line in the constitution keeps this in force: "Interface work follows `DESIGN.md`. A change of look changes that file first." This repository has an [extension](https://github.com/Viraj97-SL/valyrian-design/tree/main/integrations/spec-kit) that offers these steps at the right moments.

### OpenSpec

[OpenSpec](https://github.com/Fission-AI/OpenSpec) creates a folder for each change with `proposal.md`, `specs/`, `design.md` and `tasks.md`. Its README describes `design.md` as the *technical approach*. Leave that file alone and link to the visual ones:

```text
/openspec-propose night-control-screen
Visual design is agreed: see design/decision.md, DESIGN.md and design/storyboard.md.
Cite them in proposal.md. Turn the storyboard criteria into scenarios.
```

Its scenario form suits interface states well:

```markdown
#### Scenario: Pump started
- **WHEN** the engineer confirms "Start Pump 1" and the pump reports running
- **THEN** the headline, projection, station list and log all show the new state
- **AND** no element refers to the previous deadline
```

### Kiro

Kiro's specs also use a file for requirements, one for technical design and one for tasks ([documentation](https://kiro.dev/docs/specs/feature-specs/tech-design-first/), read as an extract, so check the current names). Put the visual files in `design/`, refer to them from the requirements, and ask for the first interface task to be one reviewed section.

### The name clash

| File | Usually means |
|---|---|
| `design.md` in OpenSpec or Kiro | Architecture, data flow, technical approach |
| `DESIGN.md` in Google's format | Visual identity: tokens and reasons |

Some file systems treat the two names as the same file. If a technical one is already in the project root, save yours as `design/DESIGN.md`, and write one line in the agent instructions to explain which is which.

### How much process?

| Work | Do |
|---|---|
| New product or full redesign | Everything |
| New page in an existing design | Brief, storyboard, one section, critique |
| Small change | Follow `DESIGN.md` and look at the result |
| Throwaway prototype | Five-line brief and one sentence of direction |

## Working with AI agents

An agent is quick, tireless and well read. It is weak at knowing what is *unusual about your case*, and it judges its own work kindly. Give it what it lacks: facts, limits, and an outside look at the result.

### Prompts that fail and prompts that work

| Fails | Why | Works |
|---|---|---|
| "Make a stunning, modern landing page" | Adjectives describe most pages | "A page for a tide-table publisher. Readers are harbour pilots. They must see today's high water at their port first" |
| "Make it premium" | Calls up the costume | "It should feel as if someone checked every number. Not dark, no gold, no serif headline" |
| "Like Stripe" | Copies the surface | "Like Stripe's docs in one way: code beside the sentence that explains it" |
| "Don't use purple" | The next default takes its place | "Take the palette from the subject. Name the object each colour comes from" |
| "Give me three options" | Three colours, one layout | "Three directions that arrange the content differently: by time, by place, as a written log. First describe the obvious page, then avoid it" |
| "Improve the design" | No target | "I read the menu before the headline. Fix the order of attention. Change nothing else" |
| "Make it responsive" | Stacks everything | "On a phone the job is to judge one fault and act. Put that first. The list of 36 can wait" |
| "Is it good?" | It will say yes | "List the three weakest things in this screenshot, with where and why. No praise" |

Patterns inside the right-hand column:

1. **Name the person and the moment.** 03:00 and alone is worth more than ten adjectives.
2. **Give real words.** Paste the real names, long ones included.
3. **Ask for the obvious answer first.** Once it is written down, it can be avoided.
4. **Limit the change.** Say what must stay.
5. **Ask for a reason in one line**, and reject "clean", "modern" and "elegant".
6. **Make it look.** Ask for screenshots at named widths, and for what it sees in them, before it says that it is done.

### Turn corrections into rules

You say, "Not amber there." The agent fixes it. Tomorrow another session does it again. Write it down in the right place:

| Kind of lesson | Put it in | Example |
|---|---|---|
| Judgement | `DESIGN.md`, Do's and Don'ts | "Amber marks the one thing to do, because the eye finds only one" |
| Mechanics | Tokens or shared CSS | `--accent`, `.lane` |
| Hard limit | An automatic check | Contrast at least 4.5:1 |

Vercel describes a similar split for keeping its agents on brand ([article](https://vercel.com/blog/how-our-agents-build-on-brand-pages-with-design-md), read as an extract). 6G Studio describes making many layouts in batches, choosing one, and recording corrections as rules ([case study](https://tympanus.net/codrops/2026/12/04/6g-studio-portfolio/), read as an extract).

### What to keep for people

- Choosing the direction.
- Saying whether the content is true.
- Watching a real user try the task.
- Deciding that it is finished.

### An honest limit

We have no proof that this process gives better pages. In this project's [first blind comparison](https://github.com/Viraj97-SL/valyrian-design/blob/main/evals/README.md), with one brief and one voter, the version made *without* the skills won. One vote shows very little, but it should stop anyone promising results. The process makes decisions visible and cheap to change. Good judgement still has to come from somewhere.

## Common mistakes

| You see | Cause | Fix |
|---|---|---|
| Three directions look related | One layout in three colours | Arrange by a different thing each time |
| One good option and two weak ones | The author had already chosen | Make each one you could defend |
| The build slides back to cards | Direction was not in the tasks | Name the storyboard section in each task |
| Endless small changes | Critique without a brief | Judge against the one job |
| Beautiful sample, broken page | Placeholder content | Real words from the first day |
| "Final" design has no error state | States were left for later | Put them in the storyboard |
| The same correction every week | Never written down | Make it a rule |

## Exercises

1. Turn "Create a sleek website for our bakery" into a brief that an agent can use.
2. A colleague says, "The heading should be bigger." What do you ask?
3. Your three directions are a dark version, a light version and a colourful version. What now?
4. You use OpenSpec and want to record your colours. Where?

**Answers**

1. For example: "A page for a bakery that bakes twice, at 05:00 and 14:00. Visitors are neighbours on phones who want to know what is still warm. Show first what came out of the oven and when. It should feel busy and generous, not rustic. No script lettering, no wheat drawings. Here are the 14 products with prices." Mark anything you do not know, and ask the baker.
2. "What did you look at first?" The real fault may be a loud picture beside it.
3. That is one direction. Return to the list of things only this subject has and arrange the content by three different ones, such as time, place or maker.
4. In a visual `DESIGN.md`, or `design/DESIGN.md` if there could be confusion. Link to it from the proposal. The `design.md` inside a change is for the technical approach.

## Checklist

- [ ] The brief names a person, a moment and one job.
- [ ] Fifteen things only this subject has are listed.
- [ ] The obvious page is written down.
- [ ] Three directions differ in idea, layout and type, and use the same real content.
- [ ] A person chose, and their words are recorded.
- [ ] Tokens have reasons.
- [ ] The storyboard has yes or no criteria, and they are in the spec.
- [ ] One section was built and reviewed before the rest.
- [ ] Critique was done on screenshots, starting with description.
- [ ] Each rejection became a rule.

## Sources

Opened: the README files and templates of [Spec Kit](https://github.com/github/spec-kit), the README of [OpenSpec](https://github.com/Fission-AI/OpenSpec), [Google's DESIGN.md](https://github.com/google-labs-code/design.md), and the pump-control samples, which were rendered in Chromium.

Read as search extracts: Viget, 18F, Figma, Codrops, Vercel and Kiro. The gates, templates and critique script are this project's conventions, built from common practice.
