# Pieces: the bar

The owner rejected our earlier work as flat cartoon drawings. They pointed at a library of single components where each one is a REAL-FEELING OBJECT on a lit stage that does one thing perfectly when touched: smoked glass, brass, wax, liquid, paper, stone. That is the level. Their work may not be copied or recreated; ours lives in its own world: myth, fantasy, old instruments, mystery. No trademarks or names from Tolkien, Game of Thrones or Harry Potter.

## What good means here
1. **Material truth.** Someone glancing at a still should think "photo or film render". Correct reflections, fresnel, soft contact shadow, depth of field or falloff, micro-roughness, wear on edges, subsurface or emission where the material has it. No flat vector fills, no outlines, no emoji, no plain CSS gradients pretending to be 3D.
2. **One object, large, centred,** filling 45 to 70% of the stage height. A quiet stage in a colour chosen for the object, with a light source you can point to. Nothing else on the page: no headings, no cards, no explanation text beyond what the component itself needs.
3. **One behaviour with physics.** Springs, weight, inertia, liquid, heat. It answers within a frame, overshoots a little, settles. It is alive at rest (tiny idle motion) and delightful to repeat. There must be a moment worth recording.
4. **It is still a real control.** Real button, slider, tabs, dialog semantics; keyboard; visible focus that suits the object; touch; states announced. prefers-reduced-motion keeps function with calm changes. A static fallback image or CSS version if WebGL is missing. Pause when off screen or hidden. DPR capped at 2. 60 fps on a laptop GPU.

## How to get there
- Choose the right technique: three.js (shared copy at ../_shared/three.module.min.js, r187, with RoomEnvironment addon) with MeshPhysicalMaterial, custom environment maps you generate (softbox rectangles in a PMREM scene), shader patches (onBeforeCompile), raymarched SDF shaders in raw WebGL2 for liquids, wax, glass, mist; canvas 2D only for paper or ink where it truly suits.
- Light like a product photographer: dark room, one big softbox, one strip rim light, a warm practical. Reflections make materials; build a custom env scene, never rely on a default.
- ACES or AgX tone mapping, subtle grain, slight vignette, soft bloom only from truly bright things.
- Procedural detail: noise-driven roughness and normal, scratches, patina, grain. Bevel every edge.
- **Blender 5.3 is available** for baking real renders, sprites, normal/height maps or image sequences: /tmp/bpy/bin/python yourscript.py (import bpy; Cycles CPU). See workshop/tools/blender-example.py for a working example of lights, materials, denoising. Keep test renders under a minute and to what truly improves the piece. Store results as WebP, under 600 KB per piece in total.
- Playwright Chromium (global; never install) renders WebGL in software here, slowly: launch with args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']. Use small viewports (900x640) while iterating, one browser at a time, scripts under a minute.

## Files, per piece, in plugins/valyrian-design/skills/design-pieces/assets/<id>/
- index.html: the demo stage. Standalone, relative paths, no network.
- <id>.js: ES module, `export function mount(element, options = {})` returning `{ destroy(), ...api }`; dispatches CustomEvents; no globals. Readable, commented where the trick is.
- <id>.tsx: thin typed React wrapper around mount.
- piece.json: {"id","title","category" (Button|3D|Navigation|Card|Input|Loader|Text|Background),"what" (one or two vivid sentences),"touch" (what to do to it),"tech","tags","size_kb","prompt"} where prompt is a complete, self-contained prompt (250 to 500 words) someone could paste into an AI to build a piece like this, with materials, lighting, physics numbers, states and accessibility.
- still.webp: 1200x900 of its best moment, under 150 KB.

## Process (required)
Look at reference in your head: how does this object really look under a softbox? Write the light setup down. Build. Screenshot. Put the still next to the question "would a stranger believe this is a real object?" If not, change light and material first, geometry second, effects last. At least six look-and-fix rounds per piece. View it at rest, mid-action and at the end of the action, also 390 px wide. Throw a piece away and restart it rather than polish something flat.
Do not commit. Touch only your own piece folders. Never edit _shared.
Final report under 150 words: ids, what was verified, honest weak spots.

# Second batch (additions)
- The owner has seen the first 13 and said yes, build it all. They are the reference: open assets/*/still.webp (dragon-egg, wax-seal, keyring, lantern, potion are the high mark) and read one or two of their .js files for how lights, environment, tone mapping, focus, fallback and lifecycle are done. Do not reuse their subjects: astrolabe, dragon egg, d20, wax seal, obsidian slab, lantern, foil card, sealed letter, keys, hourglass, potion flask, moonlit slate, misty lake.
- Shared three.js: ../_shared/three.module.min.js (r187). Chrome blocks modules on file://, so start your own python3 -m http.server on a free port from design-pieces/assets, and stop only that one.
- Support files must sit in the piece folder and be named in piece.json under "files" (every file the piece needs at runtime, except _shared). If you embed or ship a font, add its OFL text to the folder.
- Performance matters more now: aim for under 6 ms GPU per frame at 1440x900 on an integrated GPU. Share materials, keep shadow maps at 1024, bake what does not move, render on demand when nothing changes, drop resolution when frames run slow.
- Each piece needs its own light setup and stage colour; do not default to dark green, burgundy or navy again. Pale stone, sand, ice, ochre, fog, plaster and daylight are welcome.
- The machine has few cores: one browser at a time, small viewports, scripts under a minute, no polling loops.

# Third batch (additions)
- There are now 26 approved pieces. Also look at gold-coin, crystal-key, gold-leaf, door-knocker and grimoire-tabs: baking light and detail in Blender (/tmp/bpy/bin/python yourscript.py) into small WebP textures, then relighting or moving them live, gives the best look for the least cost. Prefer it.
- This batch is for real client sites, not fantasy: contemporary, tactile, desirable. Think of the best product photography.
- Reasons pieces were sent back before: glass that looked milky, a finished state that was not the best frame, default system type (Times) in the picture, text under 4.5:1, background objects that read as coloured blocks, metal that read as stone. Check these before you report.
- Fonts: choose from design-library/fonts, add the licence as <font>-OFL.txt, and never one with a Reserved Font Name.
- Never stop a server or browser you did not start: kill by your own process id, never by name. Bind your server to 127.0.0.1 on a random port above 20000.
- Write sample text without "he" or "she", brands, or names from books and films. No em dashes.

- Exactly one animation loop: if a frame sets raf = 0 and anything inside it can call wake(), guard the reschedule with if (!raf). Check by counting pending requestAnimationFrame callbacks while dragging, resizing and pressing keys.
