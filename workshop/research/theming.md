# Stage colour and soft edge: all the pieces

- **live**: the surround is drawn live, so its colour could truly change.
- **baked**: the picture was rendered once. A colour needs the object cut from its ground.
- **scene**: a full-frame background. Left alone.

Count: 34 live, 17 baked, 10 scene.

The sort comes from reading the render code, the options and the stills. Pieces added after the pass are sorted from their descriptions only.

| Piece | Kind | `stage` | `edge` | Note |
|---|---|---|---|---|
| astrolabe | live |  |  | three.js on a dark ground |
| balance-scales | live | yes | yes | sweep and figures matched; scales keep their shadow |
| balloon-words | live |  |  | has a `wall` colour already |
| book-spines | live |  |  | added after this pass; not tried |
| brass-bell | baked |  |  | added after this pass; not tried |
| candle-timer | live |  |  | added after this pass; lit by its own flame at dusk |
| ceramic-card | live | yes | yes | table matched; plinth lit in the same colour |
| citrus-slice | baked |  |  | photographs of the fruit on wet slate |
| clay-loader | live | yes | yes | studio paper matched |
| compass-nav | baked |  |  | photographed chart table and room |
| crystal-ball | baked |  |  | photographed room, seen again inside the glass |
| crystal-cavern | scene |  |  | the cave is the piece |
| crystal-key | baked |  |  | photographed plaster; caustics fall on it |
| door-knocker | baked |  |  | photographed door |
| dragon-egg | live |  |  | three.js; light from the cracks needs a dark ground |
| drawer-nav | live |  |  | has a `table` colour already; cabinet is photographed |
| ember-ring | baked |  |  | photographed ash bed |
| enamel-line | live | yes | yes | table and caption matched |
| espresso-pour | baked |  |  | photographed counter; the glass refracts it. Soft edge tried and not merged |
| fate-die | live |  |  | three.js on leather; the leather is part of the object |
| film-camera-dial | live |  |  | added after this pass; not tried |
| foil-card | live | yes | yes | wall matched; the old linear RGB form still works |
| frost-thaw | baked |  |  | photographed wall; the window is set into it |
| glass-search | live | yes |  | the print is mounted on a sheet of the colour, with a wider margin; no `edge` |
| gold-coin | baked |  |  | photographed travertine |
| gold-leaf | live |  |  | has a `table` colour already |
| grimoire-tabs | baked |  |  | photographed cloth |
| hourglass | live | yes | yes | plain sweep with a live shadow and a contact shade |
| instant-photo | live | yes | yes | the flat colour takes the ash table's place |
| key-switch | baked | yes |  | desk replaced: fitted outline plus a multiply shadow layer (`ground.webp`); no `edge` |
| keyring | live |  |  | has a linear RGB `stage` already |
| lantern | live |  |  | a theme switch: its room is the point |
| leaf-shadow | scene |  |  | background |
| letterpress-title | live |  |  | added after this pass; not tried |
| marble-bars | live | yes | yes | wall, floor and lettering matched |
| mist-valley | scene |  |  | landscape |
| molten-title | live |  |  | sand mould has a `sand` colour |
| moon-ink | live |  |  | moonlight on slate needs the dark |
| moon-phases | baked |  |  | photographed travertine |
| neon-sign | live |  |  | has a `tile` colour already; the glow needs a mid or dark wall |
| night-sea | scene |  |  | seascape |
| obsidian-hold | live |  |  | three.js on a dark ground |
| paper-globe | live | yes | yes | sweep and lettering matched |
| perfume-bottle | baked |  |  | photographed silk; the flask bends it |
| pool-water | scene |  |  | background |
| potion | live | yes | yes | plain sweep with a live shadow; the liquid keeps its own light |
| price-tag | live | yes | yes | the linen photograph is dyed; `edge: 'fade'` keeps the painted edge, see `edgeColor` |
| quill-ink | live |  |  | paper on leather; the leather is drawn live |
| rain-window | scene |  |  | the view is the piece |
| rune-dial | scene |  |  | the stone wall fills the frame and the dial is cut into it |
| sand-garden | scene |  |  | the sand is the piece |
| sealed-letter | live |  |  | three.js; slate under the letter |
| silk-field | scene |  |  | background; already has a `color` |
| split-flap | baked |  |  | photographed wall and case; the board fills a phone screen, so a fade eats it |
| studio-fader | baked | yes |  | desk replaced: fitted outline plus a multiply shadow layer (`ground.webp`); no `edge` |
| terrazzo-tabs | live | yes | yes | backdrop matched; compact bar is already clear |
| vinyl-player | baked |  |  | photographed deck; it fills the frame, so a fade eats the turntable |
| wax-seal | live | yes | yes | envelope and writing matched |
| window-blinds | scene |  |  | background |
| wood-toggle | live | yes | yes | paper and lettering matched |
| zip-reveal | live |  |  | has a `wall` colour already |

## How the matched colour works

Lighting a surface painted the asked-for colour does not give that colour on screen: the film curve and the light change it. So the piece runs its own film curve backwards (`unfilm` in `stage-option.js`) to find the light the bare surface must send out, then multiplies the shadows onto that. Highlights, vignette and window shadows are eased off toward the edges. Corners come out within 3 of 255 (`theming-check.mjs`). For the two photographed desks, `ground.py` fits the object's outline to its depth picture and keeps the ground's shadow as a multiply layer.

## Limits

- Without WebGL, photographs keep their own colours. Drawn fallbacks follow `stage`.
- `edge: 'fade'` without `stage` keeps the default lettering colour.
- Under 600 px wide, most matched pieces fade only a thin border. The width is read at mount.
- Pieces that already had a `stage` option now render that exact colour on screen, which is not quite what they did before.
- `price-tag` already used `edge` for the painted edge of the card. `edge: 'fade'` asks for the soft edge and `edgeColor` then sets the paint.
- `key-switch` and `studio-fader` cut the object out with a fitted outline. A re-rendered plate means running `ground.py` again.
- `stage-option.js` is one file copied into each piece that uses it, so a copied folder still works on its own.
