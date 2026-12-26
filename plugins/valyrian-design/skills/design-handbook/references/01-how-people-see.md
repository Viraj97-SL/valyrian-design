# How people see a page

## In short

- People judge how a page looks in a fraction of a second, before reading. That judgement is about appeal. It is not proof of trust or ease of use.
- One thing leads each screen, one or two things support it, and everything else is quiet. Decide this order in words before you write CSS.
- Make differences obvious. If two sizes differ by less than about 1.25 times, make them the same or push them further apart.
- Contrast comes from size, weight, colour, space and position. Use two of them for the lead item, not all five.
- Group by distance first. Space inside a group should be about half the space around it, or less.
- Put boxes around things only when distance cannot do the job.
- Keep the skeleton familiar. Spend surprise on one element: type, image, proportion or an interaction.
- Test with a blur, with the colour removed, and by swapping the logo for a competitor's.
- Pages look generated when every element gets the same moderate emphasis. The cure is a decision about what matters, not more decoration.

Terms such as *hierarchy* and *Gestalt* are explained where they first appear. The running example is a made-up seed library in a made-up town called Pennock. Members borrow packets of seed in spring and return some of their harvest in autumn. It appears in chapters 1 to 4, so you can watch one project grow.

## 1. The problem

Here is the page for one packet of seed. All the information is correct. Nothing is broken.

```text
+--------------------------------------------+
|              Runner bean                   |
|              Painted Lady                  |
|   A climbing bean with red and white       |
|   flowers. Good in cool summers.           |
|                                            |
|  [ Sow ]      [ Height ]     [ Harvest ]   |
|  [ May ]      [ 2.5 m  ]     [ Aug-Oct ]   |
|                                            |
|     ( Borrow a packet )  ( Learn more )    |
+--------------------------------------------+
```

A visitor in May has one question: can I sow this now, and may I take one? The page answers it, but in the same voice it uses for everything else. The title is slightly larger than the text. Three boxes have equal size and equal borders. Two buttons sit side by side as if they were equally likely choices.

The visitor must read everything to discover what matters. That is the problem this chapter solves. **A good page tells people where to look before they have read a word.**

This is called *visual hierarchy*: the order of importance that the design gives to things, seen through their size, weight, colour, space and position.

## 2. What the eye does

### You see sharply in one small spot

Hold your thumb out at arm's length. The area you see in full detail is roughly the size of your thumbnail. Everything around it is softer. You feel as if you see the whole screen clearly because your eyes jump several times a second, and your brain joins the pieces.

These jumps are not random. Your blurred side vision suggests where to look next. It picks up large shapes, strong differences in lightness, isolated objects, faces and movement. It cannot read small text.

```mermaid
flowchart LR
  A[Blurred view of the whole screen] --> B[Something stands out]
  B --> C[Eyes jump there]
  C --> D[A few words are read]
  D --> E{Worth staying?}
  E -- yes --> F[Next strongest thing nearby]
  F --> C
  E -- no --> G[Leave or scroll]
```

So your page is seen twice: first as a blurred arrangement of dark and light shapes, then as words. If the blurred version says nothing, the reader starts with no guide.

This is why designers squint at their work. Squinting removes detail and leaves the version that side vision gets.

### Some differences are found without searching

Look for the odd one out in each row.

```text
a)  o o o o o o O o o o o
b)  E F E E F F E L E F F E
```

In the first row the large circle finds you. In the second row you must check each letter to find the L. Research on visual search, starting with work by Anne Treisman in 1980, separates these two cases. A difference in one simple feature, such as size, colour, tilt or movement, tends to *pop out*. A difference made of small details or combinations needs a slow search.

The lesson is practical. If an item must be found fast, give it one simple difference that nothing else nearby has. A red "Late" in a table of plain dates pops out. A red "Late" in a table where every row has a coloured label does not.

**Popping out depends on the neighbours.** Emphasis is a relationship, not a property of the item. This is the most useful sentence in the chapter.

## 3. First impressions

Several experiments showed people screenshots of real websites for very short times and asked how appealing they were.

- A 2006 study by Lindgaard and colleagues is reported to show that ratings after 50 milliseconds agree well with ratings after a longer look.
- Later work by Tuch and colleagues reports effects at 17 milliseconds. Two things mattered: visual complexity, and how typical the site looked for its kind. Simple and typical pages scored best.
- Reinecke and colleagues found that colourfulness mattered too, but less than complexity.

Read these carefully, because they are often stretched. They measured **appeal**. They did not measure trust, understanding or sales. Studies of cash machine layouts also suggest that people expect attractive designs to be easier, even when they are not. So "it looks great" never replaces a test of whether people can finish the task.

### Familiar, but not dull

Why would simple and typical pages please people? One theory is *processing fluency*: we like things that our minds handle easily. Clear shapes, strong separation from the background, repetition and symmetry all make seeing easier.

If that were everything, the best page would be blank. It is not, because people also like to be interested. Interest comes from something new that turns out to make sense. Psychologists treat ease and interest as two separate routes to liking.

```text
 liking
   ^            ____
   |         __/    \__        too plain: easy, nothing to notice
   |       _/          \_      too much: nothing can be understood
   |     _/              \_
   |    /                  \
   +--------------------------> richness
        blank    ?    chaos
```

The shape is a sketch, not measured data. Some studies found mostly a downward line, with only a weak hump. But the design strategy is sound, and it is worth memorising:

> Make the structure easy, so you can afford one thing that is unusual.

Keep navigation, search, basket and main action where people expect them. Then spend your one surprise. The seed library could show each bean at the size of a dinner plate. The visitor still knows where the menu is.

## 4. Five kinds of contrast

*Contrast* means a visible difference. Here are the five you control on a still page.

| Kind | Quiet end | Loud end | Good for | Danger |
|---|---|---|---|---|
| Size | 16px | 200px | Setting the lead | Everything becomes large |
| Weight | 400 | 800 | Names, totals, labels inside text | Bold everywhere reads as grey noise |
| Colour | Near the ground | Far from the ground in lightness or strength | Actions and exceptions | Colour alone excludes some people |
| Space | Crowded | Alone | Giving calm importance | Empty space with nothing worth isolating |
| Position | Bottom, right | Top, left (in left-to-right languages) | Order of reading | Hiding a key action in a corner |

Movement is a sixth. It is so strong that it should be rare.

### Make differences large enough

A 17px label beside a 16px label looks like a mistake. A 48px heading beside 16px text looks like a decision. We notice change in proportion to what is already there: one more candle matters in a dark room, not in a bright one. So think in ratios, not in pixels.

| Ratio | What it says |
|---|---|
| 1 to 1.2 | Same thing, perhaps an accident |
| 1.25 to 1.5 | A level apart |
| 2 to 3 | Clearly more important |
| 5 or more | This is the subject of the page |

These numbers are craft convention. No study sets them. They are still a good alarm. Many flat pages use 16, 18, 20, 24 and 32 for five kinds of text, so every neighbour is only a step of about 1.2 away.

### You can also turn things down

When the lead item is not strong enough, the first instinct is to make it louder. Try the opposite. Make the neighbours quieter: smaller, regular weight, softer colour, fewer borders. The lead item rises without changing.

There is a floor. Text needs a contrast ratio of 4.5:1 against its background, or 3:1 when it is large (WCAG 2.2, a standard). "Quiet" must never mean "unreadable".

### Worked example

First write the order in words. For the packet page:

1. What it is: Painted Lady.
2. Can I act now: sow in May. Borrow.
3. What it is like: height, harvest, description.
4. Everything else.

Now give each level a clear step. This is the "before", written the way many pages are written.

```html
<section class="before">
  <h1>Runner bean: Painted Lady</h1>
  <p>A climbing bean with red and white flowers. Good in cool summers.</p>
  <div class="facts">
    <div><b>Sow</b> May</div>
    <div><b>Height</b> 2.5 m</div>
    <div><b>Harvest</b> Aug to Oct</div>
  </div>
  <button>Borrow a packet</button> <button>Learn more</button>
</section>
<style>
  .before { text-align: center; font: 16px/1.5 system-ui, sans-serif; padding: 24px; }
  .before h1 { font-size: 24px; }
  .before .facts { display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; margin: 24px 0; }
  .before .facts div { border: 1px solid #ccc; border-radius: 12px; padding: 24px; }
</style>
```

And the "after". The content is almost the same. The order is now visible.

```html
<section class="packet">
  <p class="kind">Runner bean</p>
  <h1>Painted Lady</h1>
  <div class="act">
    <p class="now">Sow it now, until the end of May.</p>
    <button>Borrow a packet</button>
  </div>
  <div class="more">
    <p>A climbing bean with red and white flowers. Good in cool summers.</p>
    <dl>
      <div><dt>Height</dt><dd>2.5 m</dd></div>
      <div><dt>Harvest</dt><dd>August to October</dd></div>
    </dl>
  </div>
</section>
<style>
  .packet { background: #f2e9f8; color: #2b152f; font: 1.0625rem/1.5 system-ui, sans-serif;
            padding: clamp(1.25rem, 5vw, 4rem); }
  .packet p, .packet h1, .packet dl, .packet dd { margin: 0; }
  .packet .kind { font-size: 1.5rem; }
  /* Level 1: size does nearly all the work, about 7 times body text on a desktop */
  .packet h1 { font-size: clamp(3.5rem, 14vw, 7.5rem); line-height: .88;
               letter-spacing: -.04em; font-weight: 800; margin-left: -.04em; }
  /* Level 2: weight, plus the only strong colour on the page */
  .packet .act { display: flex; flex-wrap: wrap; align-items: center;
                 gap: 1rem 2rem; margin: 2.5rem 0 5rem; }
  .packet .now { font-size: 1.5rem; font-weight: 700; }
  .packet button { font: inherit; font-weight: 700; color: #fff; background: #cb1e1c;
                   border: 0; border-radius: 4px; padding: .8rem 1.4rem; }
  /* Level 3: ordinary text, no boxes */
  .packet .more { display: grid; gap: 2rem;
                  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
  .packet dl div { display: flex; gap: 1rem; }
  .packet dt { color: #654e6c; min-width: 5rem; }
</style>
```

What changed, and why:

- The kind of plant and the variety were one flat line. The variety is what people compare, so it got the size.
- "Sow: May" was a fact. "Sow it now, until the end of May" is an answer. **Better words are often the cheapest hierarchy.**
- The second button disappeared. "Learn more" competed with the action and promised nothing specific.
- The boxes went. Alignment and space hold the facts together.
- The text moved to the left edge, so the eye returns to one line each time.

## 5. How the eye groups things

In the 1920s a group of psychologists in Germany studied how people see separate marks as wholes. *Gestalt* is German for form or shape. Their principles are still the best tool for interface layout, because they describe what the viewer will assume without being told.

**Proximity.** Things close together belong together.

```text
 Broken:                    Fixed:
 Sow                        Sow
                            May
 May
                            Harvest
 Harvest                    August

 August
```

On the left, each label is as close to the wrong value as to the right one. Equal gaps give no information. Rule of thumb: the gap between groups should be at least twice the gap inside them.

**Similarity.** Things that look alike are assumed to act alike. If links are red, then red text that is not a link is a small lie. If two cards look the same, people expect the same kind of content.

**Common region.** Things inside one boundary belong together. In Stephen Palmer's experiments a shared region could beat proximity and similarity. That is why cards are so powerful, and why they are overused. When everything has a box, the strongest grouping tool says nothing.

**Continuity.** The eye follows a line. A shared left edge is an invisible line, and five different left edges are five broken ones.

**Closure.** We complete shapes that are cut off. A photograph that runs off the right of a phone screen says "there is more this way" without an arrow.

**Figure and ground.** We decide what is an object and what is behind it. Clear separation is restful. Text on a busy photograph is tiring because the two keep changing roles.

### When principles disagree

They often do. Two buttons look alike (similarity says "same") but one is far away (proximity says "different"). Decide the grouping you want, then make all the signals agree. Use the weakest signal that works, in this order: **space, then alignment, then a line, then a background, then a box with a border and shadow**. Each step costs more visual noise.

## 6. Focal points and the path

A *focal point* is where the eye lands first. A screen should have one. Around it, plan the path: what will they see second and third?

You make a focal point by breaking a pattern: a large thing among small ones, a dark shape in a pale area, a curve among straight lines, a lone object in empty space. The pattern has to exist first. A page where every section is a special effect has nothing to break.

Check the path like this:

1. Take a screenshot at 390px and at 1280px wide.
2. Blur it, using the tool below.
3. Write the first three things you notice, in order.
4. Compare that list with the order you wrote in words.

```js
// Paste into the browser console. Run it again to switch off.
(() => {
  const root = document.documentElement;
  const on = root.dataset.squint === '1';
  root.dataset.squint = on ? '' : '1';
  root.style.filter = on ? '' : 'blur(8px) grayscale(1)';
})();
```

The grey filter matters. If the main action vanishes without its colour, it depends on colour alone, and some of your visitors never had that signal.

### Scanning

You may have heard that people read web pages in an F shape: across the top, across again lower down, then along the left edge. Nielsen Norman Group reported this from eye tracking, and has since stressed that it is often misunderstood. It is not a layout to copy. It is mostly what people do when a wall of text gives them no better guide.

They describe a better pattern, which they compare to a layer cake: people run down the headings and stop where one matches their need. You can design for that:

- Write headings that carry the point. "Return a share in October" beats "Our process".
- Put the important words first in headings and list items.
- Keep headings at one consistent left edge.
- Leave more space above a heading than below it, so it attaches to its own text.

## 7. Why generated pages look average

A language model learns from many pages. When the request gives no direction, it picks likely choices. Each one is reasonable. Together they form the middle of everything: a centred headline, two buttons, three cards. Anthropic describes this as sampling from the "high-probability center" of web design. People do it as well, when they start from a template and only change the logo.

Seen with the ideas in this chapter, the average page has a precise fault. **It spreads emphasis evenly.**

| What you see | What it means | What to do |
|---|---|---|
| Three equal cards | Nobody ranked the three things | Rank them. Make the first larger, or merge the other two |
| Same padding in every section | No beginning, middle or pause | Give one section much more room, and tighten two others |
| Heading, line, icon, badge, shadow on each item | Every signal at medium volume | Keep one signal |
| Everything centred | No edge for the eye to return to | Choose a strong left edge, and centre only short single statements |
| A coloured word in the headline | The wording is not carrying the point | Rewrite the sentence |

Avoiding clichés is not enough, because the second most likely choice moves in to replace the first. Banning purple gave the world cream with a serif. Work from the other direction:

1. **Name what only this subject has.** For the seed library: seed coats with speckled patterns, sowing depths, the promise to give something back.
2. **Turn one of these into the largest thing on the page.** The depth itself could be the layout: a seed drawn 5 cm below a soil line, at real size.
3. **Swap the logo.** Put a competitor's name on the page. If it still works, the design is about the category and not about the subject.

A study reported in 2026 compared generated pages with real sites. It found similar parts, but fewer different ways of combining them. So change the composition first, and the palette later.

## 8. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Two leads | The blur shows two equal dark masses | Halve one of them |
| Timid scale | Largest heading is under 2.5 times body text on a page meant to persuade | Raise the lead, or lower the rest |
| Floating labels | Cover the page and guess which value a label owns | Halve the inner gap |
| Everything in cards | Remove all borders. Did meaning disappear? Usually not | Keep only cards that move or can be opened |
| Decoration leads | The first thing you notice is a blob, a badge or an icon | Remove it and look again |
| Soft grey text | A checker reports under 4.5:1 | Darken it. Use size and position for quietness |
| Big number, no meaning | The number is large but nobody needs it | Show what the visitor came to learn |

## Exercises

**1.** A pricing page has three plans in equal cards. Two thirds of customers choose the middle plan. A designer adds a "Most popular" badge, a coloured border, a shadow and a slightly larger scale. What is wrong, and what would you do?

**2.** A form has 16px between each label and its field, and 16px between fields. Give better numbers and the reason.

**3.** Body text is 16px. Headings are 18, 20 and 24px. The page feels flat. Name two different fixes.

**4.** Your blur test shows the photo first, then the navigation bar, then the button. You wanted headline, photo, button. What do you check?

**5.** Find the one simple difference that would make an overdue seed return easy to spot in a long table. What must you remove from the other rows?

### Answers

**1.** Four weak signals do one job. Choose one strong signal, for example a filled background on that plan and plain text for the other two. Better still, ask whether people choose by comparing. If they do, a table with one clear row per difference may serve them better than cards.

**2.** For example, 6px from label to field and 24px between fields. Proximity should join each label to its own field. With equal gaps the label is as close to the field above.

**3.** (a) Fewer, larger steps: 16, 24 and 56. (b) Keep the sizes close, and separate levels by weight and space: a bold 16px heading with 40px above and 4px below. The second suits dense tools.

**4.** The headline is probably too light, too small, or sitting on a similar tone. The navigation bar is too heavy: check for a dark background or bold links. Quieten the bar first, then strengthen the headline.

**5.** Make the word "Late" and its date bold and strongly coloured. Remove coloured labels from normal rows. Keep the word, so the meaning does not depend on colour.

## Checklist

- [ ] The order of importance is written in words.
- [ ] A blurred, grey screenshot shows the same first item.
- [ ] One lead per screen, at 390px and at 1280px.
- [ ] Neighbouring text sizes are equal, or at least 1.25 times apart.
- [ ] Space inside groups is at most half the space between groups.
- [ ] No box could be removed without losing meaning.
- [ ] Headings make sense when read alone, top to bottom.
- [ ] Navigation, search and main action are where people expect them.
- [ ] One thing on the page could belong only to this subject.
- [ ] Text passes 4.5:1, and nothing relies on colour alone.

## Sources

Opened for this handbook: [WCAG 2.2 contrast minimum](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/contrast-minimum.html) (standard); [WCAG use of colour](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html) (standard); [Anthropic, Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills) (vendor article).

Reported from abstracts, summaries or general knowledge, not opened in full. Check them before quoting:

- First impressions: [Lindgaard 2006](https://doi.org/10.1080/01449290500330448), [Tuch 2012](https://research.google.com/pubs/archive/38315.pdf), [Reinecke 2013](https://kgajos.seas.harvard.edu/papers/reinecke13aesthetics.pdf), [Miniukovich and Marchese 2020](https://iris.unitn.it/handle/11572/268612)
- Fluency and interest: [Reber, Schwarz and Winkielman 2004](https://pages.ucsd.edu/~pwinkielman/reber-schwarz-winkielman-beauty-PSPR-2004.pdf), [commentary on two routes to liking](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5519602/)
- Looks and expected ease: [Tractinsky and others 2000](https://mycourses.aalto.fi/pluginfile.php/1645430/mod_folder/content/0/Tractinsky%20%282000%29.pdf)
- Visual search: Treisman and Gelade, "A feature-integration theory of attention", Cognitive Psychology, 1980
- Grouping: [Palmer 1992, common region](https://doi.org/10.1016/0010-0285(92)90014-s)
- Scanning: [NN/g on the F pattern](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/), [NN/g on layer-cake scanning](https://www.nngroup.com/articles/layer-cake-pattern-scanning/)
- Generated pages compared with real ones: [arXiv 2612.04369](https://arxiv.org/abs/2612.04369)

Size ratios, the order of grouping signals and the logo-swap test are craft convention.
