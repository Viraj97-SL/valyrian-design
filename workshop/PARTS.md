# Interface parts: the bar

The owner asked for marquees, buttons, bento grids, calls to action and the other everyday parts. Our first ones (`design-patterns/assets/marquee.html`, `cards-and-bento.html`, `buttons-and-controls.html`) are flat drawings, a look the owner has rejected. The new ones belong to `design-pieces` and follow `PIECES.md`, all batches: read it. Research and ideas: `workshop/research/parts.md`, sections 5 and 6. Its counts are rough: do not repeat them in public text.

- Real material, real light, baked in Blender where it helps, with **live HTML text on top** that a client can change. A part that only works with our sample words is not finished: test it with short, long and German-length words, 1 item and 12 items.
- It must work inside an ordinary page: takes the page's own colour with the `stage` option where possible (see `stage-option.js` in `wax-seal`; copy it unchanged), sensible at 320 px and at 1600 px, and its height is known before pictures load.
- `piece.json` categories: Button, Card, Input, Loader, Text, Background, Navigation, 3D, and new: **Marquee, Bento, Call to action, Content** (questions, proof, prices, comparison, statistics), **Feedback** (toast, dialog, notice). Fields `job`, `sample` for required props, and a `prompt` of at least 600 characters.
- Marquee: pause button, stops on hover and focus, still and complete under reduced motion, seamless loop, links inside reachable by keyboard, direction may answer the scroll.
- Bento: size follows importance, content is a list in the right reading order, collapses to a designed phone layout and not just a stack.
- Call to action: the words say what happens next, the doubt (price, time, cancelling) is answered beside it, and it has idle, busy, done, error and closed states. It performs a callback the client supplies, and never pretends to send.
- One animation loop, off screen it stops. Under 600 KB each, under 300 KB when possible.
- No shimmer borders, glow, spotlight cards, gradient text, orbs, glass panels.
- React wrapper: first line `'use client';`, `// @ts-ignore` above the mount import, strict TypeScript with React 19.
- **Two stages. Wait for the lead after the first**: (1) one still each of your ideas, honest and lit, pushed to `workshop/review/wave3/<branch>/`, message with the commit id; (2) build the ones that are approved. Three excellent ones beat six fair ones.
