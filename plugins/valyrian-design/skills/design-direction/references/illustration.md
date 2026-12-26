# Illustration without photographs

When no real photographs exist, a drawing made for the subject beats stock pictures and empty boxes. You can draw well in SVG, CSS or canvas if you keep to things that code is good at.

## Choose what to draw

Draw the thing that explains the page. A cutaway of the building, the tool taken apart, the route, the shelf, the hill at night. If the drawing could sit on another company's site, choose again.

| Good in code | Hard in code |
|---|---|
| Buildings, tools, vehicles, vessels, instruments | Faces and hands in detail |
| Landscapes in layers, skies, water | Crowds of realistic people |
| Sections, plans, maps, diagrams | Soft animals, cloth in folds |
| Repeating patterns, prints, tiles | Handwriting |
| Food seen from above | Anything that must look photographed |

Show people small, as silhouettes, or by what they leave behind.

## Make it look drawn by one hand

1. **Pick one way of drawing.** Flat shapes, or line, or cut paper, or light on a solid object. Do not mix them.
2. **Limit the colours.** Use the page palette plus two or three tones of the main ones. Darker and lighter versions of the same hue read as light.
3. **Fix one light source.** Every highlight and shadow follows it.
4. **Start with silhouettes.** Fill the whole shape in one colour. If you cannot tell what it is, detail will not help.
5. **Get proportions from facts.** Look up or reason out real measurements and draw to scale. Wrong proportions are what make code drawings look like clip art.
6. **Three sizes of detail.** Big shapes, a few middle ones, a handful of tiny ones where you want the eye. Leave the rest plain.
7. **Overlap and crop.** Let things pass in front of each other and run off the edge. Objects floating in a row look like icons.
8. **Repeat with small differences.** Generate trees, windows, stars or stones in a loop, varying size, position and tone with a fixed seed so the picture is the same every time.

## Build notes

- Give the SVG a `viewBox`, draw in real units where possible, and reuse parts with `<symbol>` and `<use>`.
- Put colours in CSS custom properties, so themes and states can change them.
- Use canvas for thousands of marks or for shading. Keep an SVG or image fallback.
- On phones, change the crop or draw a simpler version. Do not shrink everything until labels are unreadable.
- Labels are HTML or SVG text, checked for collisions at each width.
- Give it a text alternative that says what it shows, or mark it decorative.

## Judge it

Look at it at full size and at thumbnail size. Can someone name it in two seconds? Is anything floating, bent or impossible? Would the page lose information without it? If the drawing is not good after three honest tries, use type, a diagram or the product itself. A weak drawing costs more trust than none.
