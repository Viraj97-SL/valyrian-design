---
name: design-studio
description: A photography studio in code, for making convincing product pictures when there are no photographs. Renders still images in Blender (bpy, Cycles on a CPU) with tested lighting set-ups, materials, backdrops and camera framing, in landscape and phone portrait, as WebP. Use this skill when a site or app needs product shots, hero stills, flat lays, packaging or material close-ups and the client has no usable photography, or when rendered pictures look like plastic, float, or look computer-made. For scroll-driven films and camera moves use design-cinema instead.
license: MIT
compatibility: Needs Blender 5.3 as a Python module (pip install bpy, Python 3.13) and numpy. A CPU is enough; no Blender application needed.
metadata:
  version: "0.12.0"
---

# The studio

Use real photographs when the client has them. When there are none, render the product properly rather than draw it, or use a stock picture that shows something else. A rendered picture is an illustration of the product, so say so where a buyer could take it for a photograph of the goods.

## Set up

```sh
python3.13 -m venv .studio && .studio/bin/pip install bpy==5.3.1 numpy
.studio/bin/python my-shot.py
```

Everything runs on the CPU. With a supported GPU, set `STUDIO_DEVICE=gpu` or pass `setup(..., device='gpu')` (OptiX, CUDA, HIP, Metal or oneAPI); without one it says so and uses the CPU.

## A shot

A tin with a printed label. Run this first, then change it into your product.

```python
import sys; sys.path.insert(0, '<this skill>/scripts')
import studio as st


st.setup((1600, 1200), quality='draft')                     # 'final' when it is right
at = (0, 0, 0)                                              # place shapes with at=(x, y, z)
tin = st.lathe([(0, 0), (.042, 0), (.042, .095), (0, .095)], st.painted_metal('#2f4f45', chips=.2), at=at)
lid = st.lathe([(0, .0952), (.044, .0952), (.044, .112), (0, .112)], st.brushed_metal(), at=at)
st.lathe([(.0423, .022), (.0423, .074)], st.paper(), at=at, bevel=0)           # the label: a thin band
ink = st.matte('#2a211a', .7)
st.text('ASSAM', .013, ink, at=(0, 0, .054), wrap=.0426)              # lettering wraps the band
st.text('sample label, 100 g', .0046, ink, at=(0, 0, .037), wrap=.0426)
st.backdrop('sweep', '#e6dcc6')                             # the ground goes under the lowest object
st.light('window', [tin, lid])
st.camera('product', [tin, lid])
st.render('tin.webp')                                       # also writes tin-phone.webp
```

Lettering uses the serif in `assets/fonts/`; pass `font=` for the brand's own file. Units are metres and Z is up. Build at real size: depth of field and grain depend on it. Shapes stand on their `at` height (setting `.location` later works too). Call `backdrop` after building: the ground is put under the lowest object, or `ground=` sets it.

`render` runs `st.check()` and prints `studio warning:` for anything under the ground, floating, cutting into another solid or out of the frame. Read them, then look at the picture.

## Work in this order

1. **Name the picture** in one sentence: the thing, the surface, the light. "A serum bottle on dark stone, lit from behind."
2. **Choose the light and the ground** with `references/set-ups.md`.
3. **Model the product** from turned profiles, blocks and tubes with `references/modelling.md`. Bevel every edge. Give bottles and cups a real wall.
4. **Give it materials**, then add use: `wobble`, `scatter`, smudges, a second object at an angle.
5. **Draft, open the picture, change one thing.** Six rounds is normal. Fix light before material, material before shape.
6. **Render final** (several minutes a picture, so run it in the background) and look at both framings at full size. Ask whether a stranger would call it a photograph. If not, check `references/troubleshooting.md`.

## What is in the library

| Call | Choices |
|---|---|
| `setup(size, samples, quality)` | `draft` half size and fast, `final` full size |
| `light(name, subject)` | `softbox`, `window`, `hard_sun`, `rim_dark`, `flat_lay` |
| Metals | `brushed_metal`, `polished_metal`, `aged_metal`, `painted_metal` |
| Glass and liquid | `clear_glass`, `frosted_glass`, `liquid` |
| Ceramic and stone | `glazed_ceramic`, `raw_ceramic`, `marble`, `concrete`, `plaster` |
| Soft and organic | `timber` (oak, ash, walnut), `leather`, `linen`, `paper`, `wax`, `rubber` |
| Shapes | `lathe`, `spline`, `box`, `tube`, `sheet`, `text`, `mesh`, `add_bevel` |
| Loose goods | `heap` with `dried`, `scoop` |
| Imperfection | `wobble`, `scatter`, `rounded`, `Nodes.smudges` |
| `backdrop(kind, material)` | `sweep`, `table`, `surface` |
| `camera(preset, subject)` | `product`, `hero`, `detail`, `table`, `top` |
| `render(path, phone, max_kb)` | WebP, plus `-phone.webp` framed again for portrait |
| `check(objects)` | Warnings about placing; `render` calls it |

## Swatches and examples

`assets/swatches/` holds a picture of every material (`material-<name>.webp`) and every light (`light-<name>.webp`). Look at them before choosing. Render them again with:

```sh
.studio/bin/python scripts/contact_sheet.py --sheet sheet.webp
```

| Scene | Shows |
|---|---|
| `assets/example-ceramics.py` | Hard sun, stoneware, plaster, a stem for shadow |
| `assets/example-apothecary.py` | Rim light, amber glass, oil, a printed label |
| `assets/example-desk.py` | Flat lay, leather, paper, timber, linen, brass |
| `assets/example-tea.py` | Open tin, loose leaf, scoop, room for a headline on cream |

## Rules

- One subject. Props support it and never compete with it.
- Never add a real brand, logo or label text. Label sample copy as sample.
- Keep words off the picture: set them in HTML, and leave room with `place=` and `phone_place=`.
- Give every picture alt text that says what is shown.
