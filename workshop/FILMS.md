# Making a scroll film

The owner called one film "mindblowing": `examples/cinema/first-light`. The two after it, `winter-gate` and `sandglass`, met the same bar. Yours has to stand beside them and look like none of them. Open frames 0, 30, 60, 90 and 119 of all three with Read before you design anything, then read their `scene.py`, `grade.py` and `index.html`, and `plugins/valyrian-design/skills/design-cinema`.

## What makes it work
1. **One unbroken shot in which one thing becomes another.** No cuts, no crossfades. Something seen in frame 0 is still there, and matters, in frame 119.
2. **Real light.** One clear source with a direction, soft shadows, a reason for every colour. Materials reflect; they do not glow, unless they are hot or a lamp.
3. **The last frame is a poster.** Subject at 60 to 85% of the height, calm space for the headline on one side, the best light of the film.
4. **Every stretch of ten frames has something happening.** Empty middles were the most common fault.
5. **A useful page afterwards**: something a visitor can really do, not a list of features.

## Three stages. Each needs the lead's answer before the next
1. **Look**: stills at 0, 20, 40, 60, 80, 100 and 119, each 1280 wide, separate files. Work on them until you would believe they were photographs.
2. **Motion**: an animatic of every second frame, small and rough, in one contact sheet with frame numbers. Fix jumps in shape, colour or transparency here.
3. **Final**, only after a written GO: landscape first, a sheet of the first 20 finished frames early, then portrait framed again for the tall shape, not cropped.

Push to `workshop/review/wave3/<film>/`, message the lead with the commit id, then wait. While waiting, build the page. If a note from the lead refers to an older picture than your last push, say so.

## Output
- `examples/cinema/<film>/`: `index.html`, `scene.py`, `grade.py`, `fonts/`, `frames/d/f000.webp` to `f119.webp` at 1280x720, `frames/m/` at 576x1024. Each frame folder under 5,000,000 bytes.
- First comment in `index.html`: `<!-- valyrian: {"title":"...","use":"...","poster":"frames/d/f119.webp"} -->`.
- Native scroll, frames drawn to a canvas, first frame loaded first. Reduced motion and no JavaScript show five stills with the same words. A button to watch again.
- Cycles on the CPU with denoising, the same noise seed in every frame. Compare five neighbouring frames for shimmer. Measure one final frame first and choose samples so that all 240 take under about 3 hours. Render in chunks and commit finished frames, so that a stopped machine loses little.

## Faults the lead sent back last time
- Marbled or noisy textures on something that should be smooth. Broken, faceted edges close to the camera.
- Glass that turned opaque or pink while changing. Glow used where a reflection was needed.
- Fine detail that became noise at a distance. Use fewer, bolder shapes for wide shots.
- Particles that looked like pasted petals: make them smaller, more numerous, coloured by the light they are in, with motion blur.
- Overexposed patches in the background, skies too saturated, black glass outlines with no light in them.
- The first object lost halfway, and a similar one arriving at the end.
- Page: an italic or coloured word in each headline (a sign of AI-made pages), Cormorant and similar default luxury serifs, choices that wrap 3 + 1, labels under 13 px, a header button that wraps at 390 or overflows at 320, prices that jump when a choice changes. Test every combination of choices, not a few.
- Faces already used in films: Gloock, Hanken Grotesk, Ysabeau, Figtree. Choose others from the library.
