---
name: design-pieces
description: Single interactive 3D pieces for websites that look and move like real objects, including buttons, navigation, cards, inputs, loaders, text effects, backgrounds and 3D objects such as a wax seal you stamp, a lantern theme switch, a swinging keyring menu and a glass potion loader. Each has a live demo, source, a React wrapper and a ready prompt. Use this skill when the user wants one memorable component, a 3D or tactile button, loader, card or background, a WebGL object, or something that feels physical, magical or premium.
license: MIT
compatibility: Browser components using WebGL. Framework-free modules with React wrappers. Demos need a local web server.
metadata:
  version: "0.4.0"
---

# Pieces

One object, well lit, that does one thing perfectly when touched.

<!-- table:start -->
| Folder in `assets/` | Kind | What it is |
|---|---|---|
| `lantern` | Button | A theme switch: an old brass and glass lantern on a chain, in a moonlit room. Pull the ring and the flame catches, the room turns amber, and the shadows of the cage swing across the plaster. |
| `obsidian-hold` | Button | Hold-to-confirm on a knapped slab of polished obsidian. Lava runs outward from your finger through real hairline cracks, flares when it has crossed the stone, and sets as gold seams. |
| `wax-seal` | Button | A submit button that is a pool of molten sealing wax on a cotton envelope. Press it and a brass stamp swings in, sinks, squeezes the wax up round its edge and lifts to leave a luna moth in crisp relief. |
| `astrolabe` | 3D | Four engraved brass rings hang one inside another around a star that keeps the seconds. Flick one and the rest are dragged along by friction, then the whole instrument sinks back into slow time. |
| `dragon-egg` | 3D | An egg of iridescent scales, dark until a hand comes near. Hold it and light cracks across the shell, the whole thing trembles, and an eye opens inside and looks at you. |
| `fate-die` | 3D | A twenty-sided die of smoked glass with gold poured into its numerals and a slow storm inside. Throw it across the leather and it tumbles, rebounds and stops on a number nobody chose. |
| `keyring` | Navigation | Section navigation as an iron ring of old keys. Choose one and the ring swings it round to the front while the others lag, sway and knock together; the chosen key makes a full turn and settles into the light above its name. |
| `sealed-letter` | Card | A folded sheet of heavy cotton paper held shut by crimson wax. The seal snaps along a ragged crack, crumbs scatter, and the sheet opens flap by flap with daylight sliding over the creases. The writing is real, selectable HTML. |
| `foil-card` | Card | A thick cotton fortune card with a window cut into it. Behind the window a moon, a tower and three running tides sit on separate sheets of paper, and the foil sky throws colour only when the angle changes. |
| `hourglass` | Input | A blown-glass hourglass in brass and walnut that sets a timer by being tipped. Sand rides with the glass, breaks into a slide when it gets too steep, and pours from bulb to bulb; let go and it swings upright and runs for exactly the time you chose. |
| `potion` | Loader | A corked round flask in a brass cradle fills with glowing liquor as work gets done. It turns from jade to amber as the end comes near, sheds coloured light on the table, and settles with one slow swell of light when it is ready. |
| `moon-ink` | Text | A line cut into a slab of split slate and laid with silver leaf. In the dark it is almost not there; where the moonlight falls, the chiselled walls of each letter flare and the words come up out of the stone. |
| `mist-valley` | Background | A dark lake between black pine slopes at first light. Mist lies on the water and hangs in torn shelves on the hillsides, and the low sun breaks through the trees in long shafts that move as the mist does. |
<!-- table:end -->

## Use a piece

1. Pick by what it has to do, then read `assets/<id>/piece.json`. It lists the files, what to touch, and a prompt that describes how it was made.
2. Copy the folder and `assets/_shared/` with its licence. Import `mount` from `<id>.js`, or use the React wrapper.
3. Pass your own words, colours and callbacks through the options. They are documented at the top of the file.
4. Use one or two on a page, and keep everything around them quiet. Load below the fold only when needed.
5. Try it on a real phone. If it stutters, lower the pixel ratio option first.

To see them, run `npm start` in the repository and open the address it prints. Browsers block these modules when a file is opened directly.

## Make a new one

Read `references/making-pieces.md`. Take the object from the client's own world. The pieces here share a world of myth and old instruments, and that will not suit a dentist.
