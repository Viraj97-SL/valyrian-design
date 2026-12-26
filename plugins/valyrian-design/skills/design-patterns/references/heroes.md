# Heroes: six openings, taken apart

A **hero** is the first screen of a page: what people see before they scroll. This chapter explains how to choose one, why each of six working examples is built the way it is, and how to change it without breaking it. For a wider list of sixteen types, read [openings.md](openings.md).

## In short

- Choose by the proof the visitor needs first, not by style. Object, place, person, idea and issue each have their own opening.
- One thing is largest. Everything else is at least three times smaller. (Our starting point, not a standard.)
- The first screen is finished in HTML and CSS. Scripts add behaviour, never the headline.
- Words go where the picture is quiet: sky, field, plain wall. If there is no quiet place, change the crop, not the text colour.
- Movement that starts by itself, runs over five seconds and sits beside other content needs a pause button (WCAG 2.2.2, a standard).
- Use `svh`, not `vh`, for screen height, so phone browser bars do not cover the action.
- Lift the structure. Redraw the subject. A recoloured demo is still our demo.

| You are showing | Start from | Not when |
|---|---|---|
| One physical thing whose parts matter | [hero-product-stage.html](../assets/hero-product-stage.html) | Buyers compare twenty products |
| An issue, collection or long read | [hero-editorial.html](../assets/hero-editorial.html) | There is no strong single picture |
| A place, journey or process that moves | [hero-video-poster.html](../assets/hero-video-poster.html) | The movement is only mood |
| Two things that explain each other | [hero-split-story.html](../assets/hero-split-story.html) | The two halves are unrelated |
| One rare, costly thing | [hero-luxury.html](../assets/hero-luxury.html) | Visitors arrive with questions |
| A person with a skill | [hero-portfolio.html](../assets/hero-portfolio.html) | Nobody will put their name to it |

## The problem

Ask ten people for a landing page and you often get one page ten times: a centred headline, a grey sentence, two buttons and something glowing behind. Nothing in it is wrong. It just answers no question.

Take a company that sells a coffee pot. The visitor silently asks: *what is it, is it any good, can I trust it?* "Coffee, reimagined" answers none of those. A large, honest drawing of the pot answers the first in a glance. Taking it apart answers the second. A price answers part of the third.

So before drawing anything, write one line: **"The visitor will believe us once they have seen ___."** What goes in the blank is your hero.

## The theory you need

### 1. Scale contrast

When several things are nearly the same size, the eye must compare them. When one is far larger, there is nothing to decide. This is **hierarchy**: size tells people what to read first.

```
weak                          strong
Headline   48px               PITH      550px
Subline    24px               lead line  79px
Button     18px               text       18px
2 : 1.3 : 1                   30 : 4 : 1
```

The numbers on the right are close to the magazine cover on a 1440 pixel wide screen. Notice the *gap* between levels, not the size of the first one. If two levels are within about 1.5 times of each other, merge them or push them apart.

### 2. Figure and ground

The **figure** is the thing. The **ground** is what it sits on. A plain ground makes a figure feel important because nothing competes with its outline. That is why the coffee pot stands on flat yellow and the grapefruit on flat green. If your figure already has a busy outline, give it a simpler ground, not a shadow and a glow.

### 3. Overlap says "together"

Two boxes beside each other are neighbours. When one covers part of the other, the brain reads depth and a relationship. Overlap is therefore a statement, and it should be true. In the knitwear hero, the jumper covers the hill it was made from. In the magazine, the fruit covers the title because it is in front of it, as in print.

### 4. Quiet zones

Every picture has calm areas and busy ones. Text needs calm. Look at the picture with your eyes half closed: the parts that become a single tone are your text areas.

Our knitwear hero got this wrong first. The headline crossed purple hills, sheep and a wall. The fix was not a dark overlay. The headline moved into the sky, the paragraph moved to the plain ground, and nothing else changed.

### 5. The still-image test

Imagine the hero as one screenshot on a phone with motion off. Does it still say what this is, and for whom? If not, the idea lives in the animation, and many people will never meet it.

## The six, one by one

### Product stage

**Idea.** Scrolling takes the pot apart. Each step lights one part and explains it.

**How it works.** The section is five screens tall. Inside it, the stage is `position: sticky`, so it stays while ordinary text scrolls past. A **scroll timeline** ties an animation to scroll position instead of to a clock:

```css
.act   { view-timeline: --act block; height: 500svh; }
.stage { position: sticky; top: 0; height: 100svh; }
.top   { animation: top linear both; animation-timeline: --act; animation-range: contain 0% contain 100%; }
```

`contain 0%` is the moment the section fills the screen; `contain 100%` is the moment it is about to leave. Five screens minus the one you see leaves four screens of travel, so step *n* is centred at *n* × 25%. The parts finish moving before the text arrives in the centre, and wait until it has gone. Reading time is never moving time.

Scroll speed is not touched. Taking over scrolling, known as scroll-jacking, is reported to harm control and orientation ([NN/g](https://www.nngroup.com/articles/scrolljacking-101/), seen only as an extract).

**Change.** Draw your parts as separate SVG groups in their assembled position, then give each one a `translateY`. `--step` sets how much scrolling a step needs. Metal looks like metal because of contrast: each facet mirrors something dark, something bright and the ground colour. If you change `--ground`, change `--bounce` too.

**Fails when** a step has no information and exists for the effect; when text rides over the object on a phone (here it fades before it gets there); when more than about five steps are asked of someone who wanted the price. That is why the order link sits in the top bar from the start.

### Magazine cover

**Idea.** Three flat layers: title, cut-out, cover lines.

**How it works.** All of it is stacking order. The title has `z-index: 0`, the fruit 1, the text 2. The fruit is one SVG `<symbol>` whose colours are custom properties, so the same drawing becomes a blood orange, a lemon and a lime below.

**The rule of the hidden letter.** A cut-out may cover part of the title if each letter can still be recognised. Readers rely mostly on the upper part of letters, so cover the lower part. In our first version the arch of the *h* was hidden and the title read as "Pitl". Moving the fruit down by six percent of the width repaired it. Always read your title aloud from the screenshot.

**Change.** `--masthead` and `--fruit` are both in `vw`, so they keep their relationship on every screen. Rank the cover lines: one lead in the spot colour, then a sentence, then smaller ones. If everything is a lead, nothing is.

**Fails when** the picture is ordinary, when the title is longer than about seven letters, or when paper details such as barcodes and fake creases are added. The layout carries the idea; the costume does not.

### Moving picture with a poster

**Idea.** A finished still first, then movement, with a pause button always in reach. The **poster** is the still frame shown before a video plays.

**How it works.** The poster is inline SVG, so it appears with the page. The script then asks three questions before anything moves: has the person asked for less motion, are they saving data, is the picture on screen? The scene moves because near layers pass quickly and far ones slowly. That ratio, called **parallax**, is the entire effect:

```css
.pan { animation: pan calc(var(--lap) * var(--k)) linear infinite; }
.far { --k: 26; }  .mid { --k: 12; }  .near { --k: 1; }
```

**Using real video.** Keep the controller and swap the scene:

```html
<video muted loop playsinline preload="none" poster="crossing.avif" width="1600" height="900" aria-hidden="true">
  <source src="crossing.webm" type="video/webm"><source src="crossing.mp4" type="video/mp4">
</video>
```

Leave out `autoplay`. In `apply()`, add `video.play().catch(() => {})` when `run` is true and `video.pause()` when it is not. Then a visitor who asked for calm never downloads the film. Muted is needed because browsers block sound that starts by itself ([MDN](https://github.com/mdn/content/blob/main/files/en-us/web/html/reference/elements/video/index.md)). Aim for 2 MB or less; that is our own budget. Shopify's performance team is reported to recommend a responsive poster image so that it, not the video, is the largest early paint ([Shopify](https://performance.shopify.com/blogs/blog/fast-video-banners), extract only).

**Fails when** the poster is a random frame, when text sits over a part that turns bright later, or when the pause icon changes because the page scrolled. The label here follows the visitor's choice, not the state of playback.

### Two pictures, one line

**Idea.** A hill, and a jumper knitted from it. A ridge leaves the drawing and continues in stitches.

**How it works.** Both panels are windows onto one scene in one coordinate system. Because they share coordinates, any line that crosses the edge must match. This is the whole trick, and it works for a plan and the finished building, a sketch and the product, or a map and the photograph taken there.

```html
<g clip-path="url(#left)"><use href="#land"  x="-220"/></g>
<g clip-path="url(#right)"><use href="#knit" x="-220"/></g>
```

The panels take about 62% and 42% of the width. They add up to more than the page, so they must overlap. A 50/50 split never has to decide anything, which is why it looks like a default.

One custom unit, `--u: min(1vw, 1.62svh)`, sizes pictures, headline and gaps together, so the composition scales as one object and still fits short windows.

**Change.** Find the seam first: which edge will run through something recognisable? Here it is a cottage and a sheep. Then place the panels.

**Fails when** the overlap hides the interesting part, when the phone version becomes two stacked boxes (ours keeps the overlap and crops closer), or when both panels have equal weight.

### One object, one line

**Idea.** Four elements: a name, a sentence, a link and a pearl.

**Why emptiness reads as expensive.** Space costs money in a shop and on paper, and most pages fill it. Leaving it empty says that nothing needs to be pushed. It works only if what remains is perfect: with four elements, a poor highlight is a quarter of the page.

**How it works.** A CSS gradient pearl holds the position and is the fallback. If WebGL (drawing on the graphics chip) is available, the script reads that box and paints a better pearl over it. There is no endless loop. A frame is drawn when the light or the size changes, then drawing stops. The light follows a pointer, and passes over as a phone is scrolled.

**Change.** `--size`, `--at-x`, `--at-y` and `--horizon`. For a real object, use a photograph and keep the layout. Thin type is safe only when large: weight 200 at 150 pixels has strokes as thick as normal text; at 20 pixels it nearly vanishes, so the link uses 400.

**Fails when** the visitor has practical questions and gets a mood. Put price, delivery and contact one scroll away, in plain words.

### A person, doing the thing

**Idea.** A sound designer whose hair is the shape of the sound you just played.

**How it works.** Each sound is a short list of notes: start, pitch, loudness, fade. The same list makes the audio and the drawing, so the picture is true, and someone who cannot hear it still gets its shape and a sentence. Audio starts only on a press. Without a script the buttons are simply a list.

**The pattern under it.** Replace "I am passionate about..." with ten seconds of the skill. A translator can show one sentence in three attempts. A data engineer can show a broken table and the repaired one. A joiner can show a joint opening.

**Change.** The first sentence should contain a name, a verb and a result. "I make the small sounds that tell you it worked" cannot be claimed by a dentist. Use a real portrait or an honest drawing, never a generated face passed off as a person.

**Fails when** the trick has nothing to do with the work, or when contact details are hard to find.

## Before and after

A brief: a small observatory wants more people on public nights.

*Before.* "Explore the Universe" centred over a galaxy photograph, two buttons.

*After.* The blank from the first section reads: "The visitor will come once they have seen that tonight is worth it." So the hero is tonight's sky above the building, drawn from the date, with one line: "Saturn is up until eleven. So are we." The button says "Come tonight". The place is recognisable, the proof is current, and no other site can use it. The closest starting point is the poster hero, held still.

## Common mistakes and how to spot them

| You see | It means | Do this |
|---|---|---|
| A competitor's name fits | The idea is a style, not a proof | Return to the blank |
| Dark overlay under the text | No quiet zone | Recrop or move the words |
| Headline tiny on phones, huge on desktop | Sized only in `vw` | Mix in `rem`, check 200% zoom |
| Layout jumps as it loads | Media without a size | `width` and `height`, or `aspect-ratio` |
| Empty first screen for a moment | Text waits for a script | Put it in the HTML, visible |
| Large monitor shows a small island | Everything capped in `rem` | Scale the main element with the screen |

## Exercises

1. *A bakery that opens at four in the morning. Fill in the blank, then choose a hero.* One answer: "once they have seen that it is baked while they sleep". Poster hero: a dark street, one lit window, the oven light moving. It must also work as a still.
2. *Your object is dark and the brand colour is dark blue. What do you change?* The ground. Pick a light or mid tone from the subject's world and keep the blue for text and the action. A glow behind the object repairs the outline but looks like every other page.
3. *A cut-out covers the title "Mill". Is it safe to hide the bottom half of the two l's?* No. What is left of "ll" could be "ii" without dots, or two bars. Cover the M, which survives, or lengthen the visible part.

## Acceptance criteria

- [ ] From one phone screenshot, a stranger can say what this is and for whom.
- [ ] The section would be false with a competitor's name on it.
- [ ] One element is clearly largest, and the main action is visible or one short scroll away.
- [ ] Complete with scripts off, and with motion reduced.
- [ ] No sideways scrolling at 320 pixels. Nothing lost at 200% zoom.
- [ ] Text over pictures has 4.5:1 contrast at its worst point, not on average.
- [ ] Anything that moves by itself for over five seconds has a working pause button, and stops off screen.
- [ ] Touch and keyboard reach everything a mouse can.
- [ ] Every price, name and quote is real or marked as a placeholder.

## Sources

- [WCAG 2.2.2 Pause, Stop, Hide](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html). Standard.
- [MDN, the video element](https://github.com/mdn/content/blob/main/files/en-us/web/html/reference/elements/video/index.md). Documentation.
- [NN/g on scroll-jacking](https://www.nngroup.com/articles/scrolljacking-101/) and [Shopify on video banners](https://performance.shopify.com/blogs/blog/fast-video-banners). Seen as search extracts only.
- We found no trustworthy test showing that one type of hero sells better than another. The advice on scale, overlap and quiet zones is craft convention. Test with your own visitors.
