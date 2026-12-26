---
name: design-studio
description: A photography studio in code, for making convincing product pictures when there are no photographs. Renders still images in Blender (bpy, Cycles on a CPU) with tested lighting set-ups, materials, backdrops and camera framing, in landscape and phone portrait, as WebP. Use this skill when a site or app needs product shots, hero stills, flat lays, packaging or material close-ups and the client has no usable photography, or when rendered pictures look like plastic, float, or look computer-made. For scroll-driven films and camera moves use design-cinema instead.
license: MIT
compatibility: Needs Blender 5.3 as a Python module (pip install bpy, Python 3.13) and numpy. CPU only; no GPU or Blender application needed.
metadata:
  version: "0.5.0"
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

```python
import sys; sys.path.insert(0, '<this skill>/scripts')
import studio as st

st.setup((1600, 1200), quality='draft')          # 'final' when it is right
jar = st.lathe([(0, 0), (.04, 0), (.04, .07), (0, .07)], st.glazed_ceramic('#d8cdbb'), bevel=.006)
st.backdrop('sweep', '#c9a78b')
st.light('window', [jar])
st.camera('product', [jar])
st.render('jar.webp')                            # also writes jar-phone.webp
```

Units are metres and Z is up. Build at real size: depth of field and grain depend on it.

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
| Imperfection | `wobble`, `scatter`, `rounded`, `Nodes.smudges` |
| `backdrop(kind, material)` | `sweep`, `table`, `surface` |
| `camera(preset, subject)` | `product`, `hero`, `detail`, `table`, `top` |
| `render(path, phone, max_kb)` | WebP, plus `-phone.webp` framed again for portrait |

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

## Rules

- One subject. Props support it and never compete with it.
- Never add a real brand, logo or label text. Label sample copy as sample.
- Keep words off the picture: set them in HTML, and leave room with `place=` and `phone_place=`.
- Give every picture alt text that says what is shown.
