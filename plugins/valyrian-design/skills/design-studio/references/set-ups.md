# Choosing a set-up

Start from what the surface does with light, then from the mood.

| Subject | Light | Ground | Camera |
|---|---|---|---|
| Cosmetics, jars, electronics, anything glossy | `softbox` | Mid-tone paper sweep | `product` |
| Food, drink, homeware, candles | `window` | Pale plaster, linen, oak | `product` or `table` |
| Ceramics, stone, concrete, fashion accessories | `hard_sun` | Warm plaster | `product`, lower for height |
| Amber or clear glass, spirits, watches, black objects | `rim_dark` | Near black, dark stone | `hero` or `product` |
| Stationery, kits, ingredients, small collections | `flat_lay` | Timber, stone, cloth | `top` |
| One texture or one join | `window` or `hard_sun` | Out of focus | `detail` |

See each one in `assets/swatches/light-<name>.webp`.

## Ground colour

- The product must separate from the ground in **lightness**, not only in hue. A white jar needs a mid ground.
- Take the ground from the brand or the product: a muted complement is safe.
- Clear glass needs something behind it to bend. On flat white it vanishes.
- Metal shows its surroundings. A dark ground gives metal dark flanks and crisp highlights.

## Steering a rig

- `turn=30` rotates every light and the reflections round the subject.
- `level=1.2` brightens. Judge the brightest part of the product, not the background.
- `area_light(centre, reach, azimuth, elevation, distance, size, power)` adds one small fill where something important is lost. Azimuth 0 is behind the camera, negative is left.

## Camera and framing

- Longer lenses (85 to 105 mm) keep bottles straight. Do not go below 65 mm for a product.
- `fstop=4` blurs props; `fstop=11` keeps a flat lay sharp.
- `focus=` takes a point or an object. Put it on the label or the front edge, not the middle.
- `place=(.68, .5)` moves the subject right, leaving room for a headline on the left.
- `phone_place=(.5, .38)` leaves room above on a phone.
- A wide flat lay is tiny on a phone. Pass a function as `render(path, phone=stack)` that moves the groups into a column (see `assets/example-desk.py`).

## Matching the page colour

A rendered ground is never one flat colour, and AgX turns pale tints greyer: a `#eee3c9` backdrop can look grey-white. Choose a more saturated backdrop than the page, draft, and compare. Then set the section's background to the colour at the picture's edge, or fade the edge with a CSS `mask-image`. Do not expect a seamless join with a flat fill. A lower `vignette=` helps.

## Time on a 4-core machine

Measured on 4 CPU cores: a simple draft takes under a minute, and one with hundreds of loose pieces 2 to 4 minutes. A 1600 by 1200 final with its phone version took 5 to 7 minutes alone, and 17 minutes for a busy scene while other renders ran. Glass, liquid and wax are the slow ones.
