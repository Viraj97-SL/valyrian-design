---
name: design-cinema
description: Makes cinematic scroll-film websites, where scrolling plays photoreal rendered frames, moves a camera or takes an object apart, with words and live effects on top. Includes a working page engine, a Blender scene and the full pipeline from idea to compressed frames. Use this skill when the user wants a cinematic, immersive, Apple-style, 3D or award-style site, a product reveal on scroll, a scroll-scrubbed video or image sequence, or asks for a page that feels like a film. For fixing one flat or generic page, use design-review first.
license: MIT
compatibility: The page engine is plain JavaScript. Rendering uses Blender 5.3 as a Python module (pip install bpy, Python 3.13) or any video turned into frames with ffmpeg.
metadata:
  version: "0.11.0"
---

# Scroll films

People call a site cinematic when three things are true: it shows something that looks **real**, the light has a **source and a mood**, and the scrollbar moves a **camera**, not just boxes. Flat vector scenes do not reach this, however well they are drawn.

**Check first.** A film needs footage, or Blender and hours of computer time, and visitors download about 4 to 5 MB. Say this before you start. Without footage or Blender, use one excellent still picture or one piece from `design-pieces`, and say which you chose.

## Work in this order

1. **One sentence.** "Scrolling cools a sword from white heat to steel." If you cannot write it, there is no film yet.
2. **Choose the source of the pictures** with `references/film.md`: the client's footage or photographs, a render, or real-time 3D. Never stock with a dark overlay.
3. **Look development.** Make single stills until one could pass for a photograph. Light and material first, shape second. Do not animate before this. Read `references/light-and-material.md`.
4. **Animatic.** Render the whole move tiny and rough. Judge pace and framing, then place the words where the picture leaves room.
5. **Final frames.** Two sets: landscape, and a separate portrait framing for phones. Never a crop.
6. **Page.** Start from `assets/page.html`. Change type, layout, words and the live layer, so it belongs to this subject.
7. **Look at it** at 0, 12, 25, 45, 60, 80 and 100% of the scroll, on desktop and phone sizes. Read every word over every frame it crosses.

## What the page must keep

- Native scrolling. The film follows the scrollbar and never takes it over.
- Frames as images on a canvas, loaded coarse to fine. Show the nearest single frame, because blending two leaves ghosts.
- Pauses: the film rests while there is something to read, and travels between.
- One live layer on top, such as embers, dust or rain, that answers the pointer and the scroll.
- The same story as stills for reduced motion and for visitors without scripts.
- Text at 4.5:1 against the busiest frame behind it. Move the words or shape the light before adding a dark box.
- About 4 to 5 MB per version, with the first frame early.

## Files

| File | What it is |
|---|---|
| `references/film.md` | Sources, camera, pacing, rendering times, compression, loading |
| `references/light-and-material.md` | Making things look real |
| `assets/page.html` | The finished page engine from the Harrow film |
| `assets/scene-example.py` | The Blender scene behind it, with commands at the top |
| `assets/post.py` | Glow and WebP compression |

A second full example, [The last move](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/last-move), has a longer camera path, a separate story for phones and its own scene. [First light](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/first-light) shows the bright, daylight version of the same method, one object turning into the next, and a page that goes on usefully after the film. [Winter gate](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/winter-gate) is the dark one: metal that catches light instead of glowing, a camera that travels from a snowflake to a landscape, and a portrait version framed again for phones. [Sandglass](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/sandglass) is the one to study for glass, liquid and one shape becoming another. [Ink and silk](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/ink-silk) is the one for cloth and for a bright, almost empty set, and its `steps.py` finds jumps between neighbouring frames. [Risen map](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/risen-map) is the one for landscape, water and a drawing that turns into the place it shows. [First fold](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/first-fold) is the one for buildings, folding, a change of scale and a story that ends where it began. [Grain to city](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/circuit-city) is the one for metal, night light and a jump in scale: one outline stays the same as grain, gold contact and glass dome, so the eye never loses it. [Blossom to honey](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/honey) is the one for food, warm light and a thick liquid that has to look real. [Come and see the sea](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/cinema/paper-plane) is the one for sky, clouds and open water, and for one shape that turns into another part by part.

For a still product picture, use `design-studio`. For a single 3D object or control inside a normal page, use `design-pieces`.
