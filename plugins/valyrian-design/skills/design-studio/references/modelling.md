# Modelling products from simple shapes

Most products are turned, boxed, bent or folded. Sizes below are real, in metres.

## Turned things: `lathe(profile)`

The profile is a list of `(radius, height)`. Begin and end on radius 0.

| Product | How |
|---|---|
| Jar and lid | Body to `(.034, .046)`, lid a second lathe 2 mm wider, with a 0.2 mm gap |
| Bottle | Base, wall, shoulder (two or three points), neck, then down the inside |
| Cup, bowl | Up the outside, over the lip, down the inside; wall 3 to 5 mm |
| Candle | Cylinder with a sunk top; `tube` for the wick; `wobble` it |
| Can or tin | Rolled rim: a 3 mm step out and back at top and bottom |
| Coin, button, puck | Very short profile with a raised rim |
| Pencil, hex nut | `segments=6` |
| Ring | A circle of points offset from the axis, `bevel=0` |

For a body with no corners (a cup, a pebble of a vase), pass a few points through `spline()` and join the pieces: `[(0, 0)] + st.spline([(.028, .003), (.042, .045), (.043, .072)]) + [...]`. A profile of straight lines shows as flat bands in the silhouette.

`bevel` rounds every corner of the profile. Use 0.5 to 2 mm on metal, 3 to 8 mm on glass and pottery.

## Liquid in glass

1. Make the glass with its wall, for example inner radius `r`.
2. Make the liquid as its own closed lathe, radius `r + .0001`, bottom `.0001` below the inner floor.
3. Stop below the shoulder. A flat top with a small bevel reads as a meniscus.

Overlapping by a hair avoids a mirror-like air gap between the two.

## Boxes: `box(size)`

Cartons, books, soap, phones, plinths. A book is a paper block with two 3 mm covers slightly larger. A phone is a box with `bevel=.008, segments=12` and a second, thinner polished box for the screen.

## Rods: `tube(points, radius)`

Handles, wire, cord, spectacle arms, stems. `taper=[1.3, 1, .4]` sets the radius at each point. Let a handle end inside the body so there is no visible join.

## Sheets: `sheet(width, depth, height=f)`

Paper, labels, cloth, leather, leaves. `height(u, v)` returns metres. A little curl or one fold is enough. Keep `height` at zero or above so the sheet does not pass through the table.

## Labels and print: `text(string, size, font=..., wrap=radius)`

A label is a thin lathe band 0.3 mm outside the bottle, with the lettering wrapped 0.2 mm outside the band. The skill's serif is used unless you pass `font=` (.ttf, .otf or .woff2). Keep sample copy generic.

## Loose goods: `heap`, `scoop`

Tea, herbs, petals and shavings are `heap(centre, radius, height, materials)` with `dried()` materials: a mound, or `height=0` for strays. Inside a tin or jar, first put a dark lathe just under the top so the heap has a bed. `scoop(material, at, turn)` makes a measuring spoon. Coffee beans, pasta and fruit need their own shapes: model one well, then copy it with random turns, or ask for a photograph.

## Anything else

Build the outline with `mesh(name, verts, faces)`, then `add_bevel`. If a shape needs sculpting (fruit, fabric drape, a figure), say that code will not make it look real and ask for a photograph or a licensed model.

## Arranging

- Odd numbers, different heights, overlap a little.
- Turn blocks 10 to 30 degrees off the camera so two faces catch different light.
- Nothing floats: the lowest point of each object is at the height of what it stands on.
