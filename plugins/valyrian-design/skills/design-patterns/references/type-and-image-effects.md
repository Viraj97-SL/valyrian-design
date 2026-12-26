# Type and image effects

Three working pages: [type-kinetic.html](../assets/type-kinetic.html), a headline that reacts; [type-reveals.html](../assets/type-reveals.html), six entrances for a headline; and [image-reveals.html](../assets/image-reveals.html), five ways to uncover a picture. This chapter teaches when an effect earns its place, how each one works, and how to keep it usable.

## In short

- An effect must do one of three jobs: explain, reveal information, or mark the one important moment. Otherwise leave it out.
- One headline entrance per page. Most run 0.4 to 1.2 seconds. (Our range.)
- The finished state is the normal state. Animation describes where things come *from*.
- Move with `transform`, `opacity` and `clip-path`. Changing font axes makes the browser redo text layout, so do it to a few letters in a box of fixed size.
- Never split body text. If you split a headline, keep one unbroken copy for screen readers.
- Anything that answers to hover must also answer to touch and keyboard. Native `range` and `radio` inputs give you most of that free.
- Reduced motion means the end result, at once.

## The problem

Open a page where every heading fades and slides up. The first one is pleasant. By the fifth you are waiting. If the script fails, the headings never arrive, because they were hidden first and shown later.

Two mistakes hide in that page. The motion means nothing, since a price and a poem arrive the same way. And the *hidden* state is the default. This chapter fixes both.

## Theory

### Let the meaning pick the motion

Say the headline, then ask what the words do. "The Tide Comes Up the Stairs" rises. "Nobody Moves the Piano" gets heavy. "One Long Breath" widens slowly. If you cannot finish "it moves like this because...", use no motion. That is a design decision, not a missing feature.

### Easing is weight

**Easing** is how speed changes during a movement.

```
arrives   fast start, long landing     cubic-bezier(.16, 1, .3, 1)
pushed    slow, fast, slow             cubic-bezier(.7, 0, .2, 1)
machine   constant speed               linear
```

Things that arrive by themselves use the first. Things with mass use the second. Linear suits things driven by scroll, because the hand already supplies the easing.

### Write from the end

```css
/* fragile: if the script fails, the text is gone */
h2 { opacity: 0 } h2.show { opacity: 1; transition: opacity .6s }

/* safe: the text is simply there; .play adds an entrance */
@media (prefers-reduced-motion: no-preference) {
  h2.play > span { animation: rise .95s cubic-bezier(.16, 1, .3, 1) both }
  @keyframes rise { from { transform: translateY(108%) } }
}
```

The keyframes have no `to`. The browser uses the element's own style as the end, so the finished look is written in one place.

### What is cheap to animate

A browser draws in steps: work out sizes (**layout**), fill in pixels (**paint**), then combine layers (**composite**). `transform` and `opacity` usually need only the last step. `clip-path` usually needs paint. `width`, `top` and font axes need all three. That is why the accordion keeps its text in a box of fixed height, measures every letter once, and then places letters with `transform`.

## Kinetic headline

**Use when** the word is physical (stretch, press, breathe, grow), short, and the page can afford a playful moment. **Not for** navigation, prices, forms, or a headline people must read quickly.

**Variable fonts in one paragraph.** An ordinary font file holds one style. A **variable font** holds a range. Each direction it can change in is an **axis**: `wght` for weight, `wdth` for width. Declare the range in `@font-face`, or CSS cannot reach it:

```css
@font-face { font-family: "Anybody"; src: url("anybody.woff2") format("woff2");
             font-weight: 100 900; font-stretch: 50% 150%; }
```

**How it works.**

1. The word is real text in the `h1`, visually hidden. The folded letters are `aria-hidden`.
2. The script measures each letter at seven points along the axes, once.
3. If widths did not change, the font has not arrived. The script stops, and the static fan from the HTML remains.
4. Each frame has one amount of air, from 0 to 1. The script finds a width for every letter so that together they fill exactly that space. Letters near the pointer open first.
5. A labelled slider and dragging change the same number. Scrolling away presses the air out. The loop ends when nothing is moving.

**Change.** `--tight`, `--wide`, `--heavy`, `--light`, and the word. Keep it under about nine letters. Letting weight fall as width grows keeps the grey tone even; the two axes together look like material, one alone looks like a glitch. Replace the bellows with something your subject owns, or remove the fold layer.

**Fails when** letters change width inside a normal line, so neighbours shake; when only `mousemove` drives it; when a fallback font is measured.

## Six headline entrances

| Entrance | Says | Works by | Watch for |
|---|---|---|---|
| Masked lines | rising, arriving | each line is a clipped box, its text moves up into it | tails of g and p cut off |
| Split at the waist | two parts meeting | two copies with opposite `clip-path` | the copy being read twice |
| Weight axis | gravity, importance | `font-weight` 100 to 900 | text gets wider as it gets heavier |
| Crossing slab | closing, uncovering | a bar scales in, text switches on behind it, bar leaves | overuse; it is common in agency sites |
| Width axis | breath, distance | `font-stretch` 62% to 125% | needs a line that cannot wrap |
| Letters out of order | windows, signals | each letter changes opacity on its own delay | screen readers spelling it out |

### Masks and the missing tails

`overflow: clip` hides everything outside a box, and tight display text has a box shorter than its letters. Give the box more room below and take the same amount back with a negative margin:

```css
.line { overflow: clip; padding-bottom: .16em; margin-bottom: -.16em; }
```

Check with a word that contains g, p and y, and with accents such as Å.

### One sentence for listeners

A screen reader may read split letters one by one. Give it a whole sentence and hide the pieces:

```html
<h2><span class="sr">Someone Is Home</span>
    <span aria-hidden="true">...split letters...</span></h2>
```

Lines are safer than letters. Real text in block spans, with a space between them in the HTML, is still one sentence and needs no copy. Avoid `aria-label` on plain spans: support is uneven, because a `span` has no role.

### Starting and repeating

An IntersectionObserver starts each entrance when 60% of the headline is visible. A reveal nobody saw is only a delay. It fires once. The "Play again" buttons are there because this is a demonstration; leave them out of a real page.

Do not delay the page's main headline. It is often the largest early paint, so hiding it also makes the page measure slower. Use an entrance lower down, or keep the text visible and animate something around it.

**Change.** Break lines by hand where the sense breaks, and size the text in container units (`cqi`) so those breaks survive. For long or translated headlines, let the text wrap and animate the whole block.

## Five picture reveals

Ask what a second look gives. If the answer is nothing, show the picture.

| Reveal | Use for | Control | Without script |
|---|---|---|---|
| Curtain | one unveiling, once | button; lifts by itself the first time | uncovered |
| Before and after | a visible change, same framing | `input type="range"` over the picture | fixed at 46%, both sides labelled |
| Duotone layers | seeing the same thing another way | radio buttons | works fully |
| Loupe | small details with a meaning | radio buttons for places, pointer as an extra | works for the named places |
| Aperture | leading into a picture from its key point | scrolling | full picture |

### Curtain

Two linen panels squeezed with `scaleX`, each towards its own side. Because the folds are painted on, squeezing bunches them like cloth. The script covers the picture, so without it nothing is ever hidden. The button both lifts and covers.

### Before and after

Two pictures lie on top of each other and one is cut:

```css
.before { clip-path: inset(0 calc(100% - var(--cut)) 0 0); }
```

An invisible range input covers both. That one decision brings arrow keys, touch and a value that is read out. `aria-valuetext` turns "51" into "51 percent before cleaning". `touch-action: pan-y` lets a finger still scroll the page. Show focus on the handle, because the input itself cannot be seen.

The two pictures must share camera, crop and light. A brighter "after" is a trick, and people notice.

### Duotone

A **duotone** maps dark to one colour and light to another. An SVG filter does it in two steps: turn colour into brightness, then look up new values.

```html
<filter id="toInfra" color-interpolation-filters="sRGB">
  <feColorMatrix values=".1 .3 .1 0 .28  .1 .3 .1 0 .28  .1 .3 .1 0 .28  0 0 0 1 0"/>
  <feComponentTransfer>
    <feFuncR type="table" tableValues=".10 .93"/>
    <feFuncG type="table" tableValues=".07 .86"/>
    <feFuncB type="table" tableValues=".05 .72"/>
  </feComponentTransfer>
</filter>
```

The first number in each table is the dark colour, the second the light one. Without the `sRGB` setting the result differs from what you picked. As a house style, duotone also makes mixed photographs look like one set. Do not use it where colour is information, such as food, clothing or skin.

### Loupe

The lens contains a second copy, enlarged by `--zoom`, and moved the opposite way. For a lens centred at `--x`, the copy moves by half the lens minus `x × zoom × width`. For photographs, load a larger file for the lens only when someone uses it.

Hover alone would leave out phones and keyboards. Here the three details are named choices, which work everywhere and tell people what is worth finding. Moving the pointer is a bonus.

### Aperture

`clip-path: circle()` grows from the lemons, the brightest thing in the picture, not from the centre. Set the start point at your subject. The final radius must be larger than 100%, or a far corner stays dark: percentages are measured from the box's diagonal divided by √2, not from the point you chose.

## Before and after, in words

*Before.* A furniture maker's page: every photo fades up, headings type themselves letter by letter, pictures zoom on hover.

*After.* Headings are still. One picture has a slider: the chair at delivery, and after ten years of use. It is the only movement on the page, and it is the argument for buying the chair.

## Common mistakes and how to spot them

| Symptom | Cause | Repair |
|---|---|---|
| Blank gaps in a full-page screenshot | hidden is the default | write from the end |
| Text nudges sideways while it animates | width changes with weight | reserve a line, forbid wrapping |
| Slider steals the scroll on phones | no `touch-action: pan-y` | add it |
| Headline read as "S, o, m, e" | split letters exposed | one hidden sentence, `aria-hidden` pieces |
| Effect looks cheap | too slow, or on everything | shorten it, then keep one |
| Works with a mouse only | built on `:hover` | start from an input, add hover last |

## Exercises

1. *Choose an entrance for "We closed the gap".* Split at the waist: the halves meet as the words say. The crossing slab also works, as something shutting. Letters out of order would contradict the sentence.
2. *A gallery has 40 pictures. Which reveal should each have?* None. Forty curtains are forty delays. Give one picture a loupe if it has a detail worth finding.
3. *Your masked headline contains "Ångström". What breaks?* The ring on the Å is cut at the top and the g at the bottom. Add padding and equal negative margin on both sides.
4. *Aperture from the top-left corner: `circle(100% at 0 0)` on a 4:3 picture. Is it complete?* No. The radius is the diagonal ÷ 1.414, but the far corner is one whole diagonal away. You need about 142%.

## Acceptance criteria

- [ ] For each effect, someone can finish "it moves like this because...".
- [ ] With scripts off, every word and picture is visible.
- [ ] With reduced motion, the end state appears at once and leftover buttons are gone.
- [ ] A screen reader meets each headline once, as a sentence.
- [ ] Everything can be done with Tab, arrow keys and Enter, and by touch, with focus visible.
- [ ] Nothing around the effect moves. Layout shift stays at 0.
- [ ] A slow font or a missing font leaves a good static headline.
- [ ] Dragging sideways on a phone never blocks scrolling down.
- [ ] Pictures have text alternatives that include what the reveal shows.

## Sources

- [WCAG 2.2.2 Pause, Stop, Hide](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html). Standard, for movement over five seconds. None of these effects run that long.
- [web.dev, font best practices](https://github.com/GoogleChrome/web.dev/blob/main/src/site/content/en/fast/font-best-practices/index.md). Documentation, on subsetting and variable fonts.
- [Chrome's scrollytelling guide](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling). Seen as an extract only; reported to advise testing for `animation-range` as well as `animation-timeline`.
- Durations, easing and the pairing of meaning with motion are craft convention and our own judgement.
