# Light and material

A stranger should glance at a still and think "photograph". Three things decide that, in this order: light, material, imperfection. Shape comes last.

## Light like a product photographer

1. Start in a black room.
2. Add one large soft light to one side. This is the picture.
3. Add a narrow strip behind, on the other side, to draw the edge. Make it a different temperature: cool against warm.
4. Add a small light only where something important is still lost.
5. Give the background its own faint light, so the dark edge of the object can be seen against it.

Shiny things show you the room, not themselves. For metal, glass and wax you are placing **reflections**: long soft rectangles that slide along the form. If metal looks like grey plastic, there is nothing bright for it to reflect.

In three.js, build a small scene of glowing rectangles and turn it into an environment map. Do not rely on a default one. Use ACES or AgX tone mapping, so bright areas roll off as they do on film. Very bright pure colours turn pale in these, so keep glowing things dimmer and more saturated than you expect.

## Material

| Material | What sells it |
|---|---|
| Metal | Roughness that varies. Darker in the hollows, polished on edges and where hands go |
| Glass | Refraction, a bright edge, dark lines where it is thick, something behind it to bend |
| Wax, marble, skin, leaves | Light travels inside and leaves nearby. Thin parts glow |
| Leather, wood, stone | Colour, bumps and shine all vary together, from the same pattern |
| Liquid | A curved edge where it meets glass, a surface that lags behind movement |
| Hot things | Colour by temperature, uneven, cooler at the edges, and the glow lights its surroundings |
| Paper | Fibres, a slight bend, light through it, a soft shadow at every edge |

## Imperfection

- Nothing has a perfectly sharp edge. Bevel everything, so edges catch light.
- Break up every flat colour and every even shine with noise at two sizes.
- Add wear where use would cause it, not everywhere.
- Things touch: a tight dark shadow where an object meets the ground, softening as it moves away.
- Lenses are imperfect too: shallow focus, a little darkening in the corners, a trace of grain.

## Judge a still

Half-close your eyes. Is there one brightest place, and is it the subject? Can you point to the light? Would you know what it is made of if the shape were hidden? If you say no to any of these, change the lights before anything else.
