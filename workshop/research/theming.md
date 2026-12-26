# Stage colour and soft edge: the 53 pieces

- **live**: the surround is drawn live, so its colour could truly change.
- **baked**: the picture was rendered once. Only `edge: 'fade'` is honest.
- **scene**: a full-frame background. Left alone.

Count: 28 live, 18 baked, 7 scene.

The sort comes from reading the render code, the options and the stills. Pieces not offered an option were not tried with one, except `vinyl-player`, `split-flap` and `studio-fader`, which were tried and withdrawn.

| Piece | Kind | `stage` | `edge` | Note |
|---|---|---|---|---|
| astrolabe | live |  |  | three.js on a dark ground |
| balance-scales | live |  |  | three.js, plaster sweep; next candidate |
| balloon-words | live |  |  | has a `wall` colour already |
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
| espresso-pour | baked |  | yes | photographed counter; the glass refracts it |
| fate-die | live |  |  | three.js on leather; the leather is part of the object |
| foil-card | live |  |  | has a linear RGB `stage` already; next candidate |
| frost-thaw | baked |  |  | photographed wall; the window is set into it |
| glass-search | live |  |  | the print is the subject; only the margin round it could change |
| gold-coin | baked |  |  | photographed travertine |
| gold-leaf | live |  |  | has a `table` colour already |
| grimoire-tabs | baked |  |  | photographed cloth |
| hourglass | live |  |  | glass and light were set up for a dark room; a pale stage needs new lighting |
| instant-photo | baked |  |  | photographed ash table |
| key-switch | baked |  | yes | photographed aluminium and room |
| keyring | live |  |  | has a linear RGB `stage` already |
| lantern | live |  |  | a theme switch: its room is the point |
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
| potion | live |  |  | traced liquid and coloured light on the table; a pale stage needs new lighting |
| price-tag | baked |  |  | path-traced linen, photographed in sun and sky |
| quill-ink | live |  |  | paper on leather; the leather is drawn live |
| rain-window | scene |  |  | the view is the piece |
| rune-dial | scene |  |  | the stone wall fills the frame and the dial is cut into it |
| sand-garden | scene |  |  | the sand is the piece |
| sealed-letter | live |  |  | three.js; slate under the letter |
| silk-field | scene |  |  | background; already has a `color` |
| split-flap | baked |  |  | photographed wall and case; the board fills a phone screen, so a fade eats it |
| studio-fader | baked |  |  | photographed desk; the desk unit reaches the edge on a phone, so a fade eats it |
| terrazzo-tabs | live | yes | yes | backdrop matched; compact bar is already clear |
| vinyl-player | baked |  |  | photographed deck; it fills the frame, so a fade eats the turntable |
| wax-seal | live | yes | yes | envelope and writing matched |
| wood-toggle | live | yes | yes | paper and lettering matched |
| zip-reveal | live |  |  | has a `wall` colour already |

## How the matched colour works

Lighting a surface painted the asked-for colour does not give that colour on screen: the film curve and the light change it. So the piece runs its own film curve backwards (`unfilm` in `stage-option.js`) to find the light the bare surface must send out, then multiplies the shadows onto that. Highlights, vignette and window shadows are eased off toward the edges. Corners come out within 3 of 255 (`theming-check.mjs`).

## Limits

- Under 600 px wide, matched pieces fade only a thin border, so the object is not clipped. The width is read at mount.
- A baked piece with `edge: 'fade'` suits a page close in tone to its picture. On a very different page it reads as a soft pool of light, or a soft panel.
- Without WebGL, photographs keep their own colours. Drawn fallbacks follow `stage`.
- `edge: 'fade'` without `stage` keeps the default lettering colour.
- `terrazzo-tabs`, `marble-bars`, `ceramic-card` and `clay-loader` already had a `stage` option. A caller who passes it now gets that exact colour on screen, which is not quite what they got before.
- `stage-option.js` is one file copied into each piece that uses it, so a copied folder still works on its own.
