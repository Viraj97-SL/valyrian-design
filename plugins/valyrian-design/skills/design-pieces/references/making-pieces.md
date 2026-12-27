# Making a piece

A piece is a control that behaves like a real object. Someone should want to touch it twice.

## What good means here
1. **Material truth.** Someone glancing at a still should think "photo or film render". Correct reflections, fresnel, soft contact shadow, depth of field or falloff, micro-roughness, wear on edges, subsurface or emission where the material has it. No flat vector fills, no outlines, no emoji, no plain CSS gradients pretending to be 3D.
2. **One object, large, centred,** filling 45 to 70% of the stage height. A quiet stage in a colour chosen for the object, with a light source you can point to. Nothing else on the page: no headings, no cards, no explanation text beyond what the component itself needs.
3. **One behaviour with physics.** Springs, weight, inertia, liquid, heat. It answers within a frame, overshoots a little, settles. It is alive at rest (tiny idle motion) and delightful to repeat. There must be a moment worth recording.
4. **It is still a real control.** Real button, slider, tabs, dialog semantics; keyboard; visible focus that suits the object; touch; states announced. prefers-reduced-motion keeps function with calm changes. A static fallback image or CSS version if WebGL is missing. Pause when off screen or hidden. DPR capped at 2. 60 frames a second on an ordinary laptop.

## Choose the object

Start from the job, then find an object that already does that job in the world. Confirming is stamping a seal. Waiting is a flask filling. Choosing a section is picking a key. If you have to explain the link, choose another object.

Give it one moment worth recording: the seal cracking, the eye opening, the keys knocking together.

## Technique

| Need | Use |
|---|---|
| Metal, stone, glass objects | three.js with physical materials and an environment you light yourself |
| Liquid, wax, mist, ice | A ray-marched shader, often at half resolution and scaled up |
| Paper, cloth, cards | Bent geometry with light through it, or a normal map |
| Ink, dust, foil flakes | Canvas or points, only where flat suits |
| Detail you cannot afford live | Bake it in Blender into textures of a few hundred KB |

For light and materials, read `design-cinema/references/light-and-material.md`.

## Movement

Use a spring for anything with weight: stiffness decides how fast, damping how long it rings, and mass how heavy it feels. Integrate with a fixed step, so it behaves the same on slow and fast screens. Let it overshoot a little and settle. At rest, add a movement so small that people feel it more than see it.

## Steps

1. Write the light setup in two lines before any code.
2. Build the object still. Work on light and material until a screenshot could be a photograph.
3. Add the behaviour. Look at it at rest, half way and at the end.
4. Add the control: a real button, slider, tab list or progress bar underneath, keyboard, focus, announcements, reduced motion, a still image without WebGL.
5. Stop it when it is off screen or the tab is hidden. Lower the resolution only while something moves and frames run slow, and return to full sharpness when it rests. Cap the canvas at about 2.6 million pixels. Show the still image if the graphics context is lost. Copy `pacer` from `price-tag/price-tag.js`. Check that only one animation loop ever runs: a handler that wakes the loop from inside a frame can start a second, and each one doubles the work.
6. Restart a piece that still looks flat after three rounds. Polishing does not fix weak light.

## Files

`index.html` is the stage. `<id>.js` exports `mount(element, options)` and returns `destroy()` and controls. `<id>.tsx` is the React wrapper. `piece.json` describes it and holds the prompt. If the piece cannot start without some values (a required prop), put made-up ones in its `sample` field; the install command prints them. `still.webp` is its best moment.

Type-check the wrappers in a throwaway strict React 19 project outside the repository, with `REPO` set to the repository's path:

```sh
mkdir tsx-check && cd tsx-check && npm init -y
npm i typescript@5 react@19 react-dom@19 @types/react@19 @types/react-dom@19
cp -r "$REPO/plugins/valyrian-design/skills/design-pieces/assets" src
npx tsc --strict --noEmit --target es2022 --module esnext --moduleResolution bundler --jsx react-jsx --lib es2022,dom,dom.iterable --skipLibCheck src/*/*.tsx
```

Run the last line again with `--allowJs` added, which is the Next.js default. Put `// @ts-ignore` above the `mount` import: TypeScript reads `./<id>.js` there as the wrapper itself.
