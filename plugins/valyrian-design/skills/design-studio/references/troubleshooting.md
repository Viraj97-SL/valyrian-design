# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Looks like plastic | One even roughness, nothing to reflect | Use a library material, `smudges` on your own; add a softbox or `turn` the rig until a long highlight runs down the form |
| Polished metal reads mostly black | It is reflecting an empty room | Name it in `light(name, subject)`, which then hangs white cards for it; use a mid or pale ground |
| Metal looks like grey paint | Metal shows only what surrounds it | Use `softbox` or `rim_dark`; darken the ground; add bevels and steps that catch light |
| Glass is black | Too few bounces, or nothing behind it | Use `setup` (16 bounces); put a lit backdrop behind; raise the rim lights |
| Amber glass is a black shape on a dark ground | Nothing behind it to shine through | Put a small emitting card behind it, hidden from the camera (see `assets/example-apothecary.py`) |
| Glass shadow is solid black | Shadow rays stop at glass | Use `clear_glass` or `liquid`, which let shadow rays through |
| Glass is invisible | Pale ground, flat light, no wall | Give it a wall of 2 to 3 mm; darken the ground; light it from behind |
| Liquid has a silver gap round it | Air between liquid and glass | Make the liquid overlap the inner wall by 0.1 mm |
| Amber liquid looks pink or peach | The tint lets too much blue through, or too little green | Use `st.AMBER`; change `density`, not the tint, to go deeper |
| Silhouette shows flat facets or bands | A profile of straight lines, or too few `segments` | `spline()` for curves; raise `segments`; keep `wobble` under 0.5 mm on smooth bodies |
| `studio warning:` in the output | Something is placed wrongly | Fix `at=`; parts that are meant to join should share a vertical axis, or ignore that line |
| A part has vanished | It is below the ground | Call `backdrop` after building it, or pass `ground=` |
| Object floats | It starts above the surface, or the light is too soft | Set the base to the surface height; lower the key; add a harder key for a contact shadow |
| Object is sunk or has holes | It passes through the table | Raise it; keep `sheet` heights at zero or above |
| Edges look like a diagram | No bevel | `bevel=` on `lathe` and `box`, `add_bevel` elsewhere |
| Too clean | Perfect shapes, no evidence of use | `wobble` 0.3 to 1 mm, `scatter` crumbs, turn things off square, chip the paint |
| Noise or blotches | Too few samples, small bright lights | `quality='final'`, `samples=256`; make lights larger; do not brighten a dark frame with exposure |
| Fine lines vanish | The denoiser smooths them | More samples, or make the lines slightly coarser |
| Texture is huge or invisible | Model is not at real size | Work in metres; keep object scale at 1 |
| Wax or marble looks like chalk | No light inside | Raise `depth` for wax; light from the side or behind |
| Everything is dull | Low light under AgX | `level=1.3`, or a paler ground; do not switch the view transform to Standard |
| Subject is cut off on the phone | Props were not in `subject`, or `phone_fill` too high | Pass every important object to `camera`; lower `phone_fill` |
| Framed far too small | A large backdrop or hidden object is in `subject` | Pass only the products |
| `No module named 'bmesh'` | `bmesh` imported before `bpy` | Import `bpy` first |
