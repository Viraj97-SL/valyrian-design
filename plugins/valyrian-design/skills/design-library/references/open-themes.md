# Open themes

## In short

- 61 themes and 68 colour scales made by other people, under open licences, with our token names. See them in [assets/open-themes.html](../assets/open-themes.html).
- Values are in [assets/open-themes.json](../assets/open-themes.json). The CSS, the page and the table below are generated from it.
- The colours are **as published**. Nothing was quietly corrected. Each failing pair is marked, with a nearby value that passes beside it.
- 193 of 610 text pairs are below 4.5:1 as published. Only 6 of the 61 themes pass every text pair: daisyUI Light, Lofi and Dracula, and Catppuccin Frappé, Macchiato and Mocha.
- Add `data-contrast="aa"` to use the adjusted values. Then every measured pair passes.
- Keep the licence text of each system you ship. It is in [licenses/](../licenses/).
- For a site that needs its own character, start from [themes.md](themes.md). These systems are familiar, and that is their strength and their limit.

## When to use one of these

Choose an open theme when **recognition or fit matters more than character**:

- The product lives beside a code editor, and readers already use Nord or Solarized.
- The project already uses daisyUI or Radix, and new parts must match.
- You need a data scale. Someone has already tested the chart schemes here for reading on maps, and inventing your own is slow.
- You need an internal tool by Friday, and nobody will remember its colours.

Choose something else when the page must be remembered. Many sites and terminals already wear these palettes.

## Use

```html
<link rel="stylesheet" href="open-themes.css">

<html data-theme="catppuccin-mocha">                    <!-- as published -->
<html data-theme="catppuccin-latte" data-contrast="aa"> <!-- failing pairs adjusted -->
<figure data-ramp="radix-blue" data-scheme="dark">      <!-- gives --ramp-1 to --ramp-12 -->
```

Copy only the blocks you use. The file holds colour, and for daisyUI also the corner radius and border width. Type, spacing and motion are yours to choose, or take them from `themes.css`.

## Why a well-loved palette can fail

Contrast is a property of a **pair**, and these palettes were made for other pairs.

- **Comments in code are meant to fade.** Most editor themes have a grey for comments that sits near 3:1. We map it to `muted`, because that is its nearest job. On a website, `muted` is a date or a caption that people must read.
- **Solarized chose moderate contrast on purpose.** Its light body text is 4.12:1. That is a design position, and it is also below the WCAG level for normal text.
- **daisyUI has no muted colour.** Its components fade the main text, so we use `base-content` at 60%. Field borders use 20%, which is why the `control` pair fails in every daisyUI theme.
- **A button colour is seldom a text colour.** We map `link` to daisyUI’s `primary`. Pale primaries, such as the one in Cupcake, make unreadable links.

So a failing row is not a fault in the original. It tells you which job the colour cannot do on your page.

## How the values were converted

1. We read the published source at a fixed version and copied the hex values. daisyUI writes OKLCH, so we converted that to sRGB hex and clipped values outside the range.
2. We gave each original colour one or more of our token names. The original name is kept in `names`. Which colour goes to which token is **our choice**, and the authors have not approved it. Labels on filled buttons are our choice in every system except daisyUI, which publishes its own.
3. The script measures 18 pairs in each theme: ten for text at 4.5:1, two for control edges and six for chart marks at 3:1. Ratios are rounded down.
4. For a failing pair it moves the lightness of the front colour in small steps, darker or lighter, until the pair passes. Hue is kept. Colour strength drops only when the screen cannot show it.

### Worked example: a link in Catppuccin Latte

The original blue `#1e66f5` on `#eff1f5` is 4.34:1. The adjusted blue is `#1b63f1`. Side by side they are hard to tell apart, and the second one passes. Compare Everforest Light: its caption grey `#939f91` must become `#687466` to pass, and you will notice that. When the change is large, look for another colour in the same system before you accept it.

## The scales

A **ramp** is a list of colours in order. In CSS each one gives `--ramp-1`, `--ramp-2` and so on.

| Kind | How many | Use |
|---|---|---|
| Interface (Radix Colors) | 31 hues, 12 steps, light and dark | Building an interface from one hue. |
| Sequential | 18 schemes, 9 steps | A number that goes from little to much. |
| Diverging | 9 schemes, 11 steps | A number with a meaningful middle, such as change from last year. |
| Categorical | 10 sets, 8 to 12 colours | Separate things with no order. |

**Radix steps have jobs:** 1 and 2 page grounds, 3 to 5 pressable parts, 6 to 8 lines, 9 and 10 solid fills, 11 and 12 text. We measured step 11 on step 2. All dark scales pass 4.5:1. Six light ones are just below: Orange 4.24, Teal 4.34, Yellow 4.41, Amber 4.43, Jade 4.43 and Green 4.48. Use step 12 there for small text. White text on light step 9 reaches 4.5:1 only for Plum, Purple, Violet, Iris and Indigo.

**Common mistakes with data colours**

- **A categorical set for ordered data.** Readers cannot tell whether green is more than purple.
- **A diverging scale with no real middle.** The pale centre then points at nothing.
- **Pale colours as thin lines.** None of the colours in Pastel1, Pastel2 or Set2 reaches 3:1 on white. They work as large areas with labels.
- **Red against green alone.** RdYlGn is easy to understand and hard to see for many colour-blind readers. RdBu or PuOr is safer.

## Sources and licences

| System | Made by | Licence | Version read |
|---|---|---|---|
| [daisyUI](https://github.com/saadeghi/daisyui) | Pouya Saadeghi | [MIT](../licenses/daisyui.txt) | npm 5.8.3 |
| [Catppuccin](https://github.com/catppuccin/palette) | Catppuccin | [MIT](../licenses/catppuccin.txt) | commit 07d02aa110ef |
| [Rosé Pine](https://github.com/rose-pine/palette) | mvllow | [MIT](../licenses/rose-pine.txt) | commit 92af52b465ab |
| [Nord](https://github.com/nordtheme/nord) | Sven Greb | [MIT](../licenses/nord.txt) | commit 1cef71605416 |
| [Dracula](https://github.com/dracula/dracula-theme) | Dracula Theme | [MIT](../licenses/dracula.txt) | commit f7dd2bb6a8a3 |
| [Solarized](https://github.com/altercation/solarized) | Ethan Schoonover | [MIT](../licenses/solarized.txt) | commit 62f656a02f93 |
| [Everforest](https://github.com/sainnhe/everforest) | sainnhe | [MIT](../licenses/everforest.txt) | commit 755cfac99d73 |
| [Kanagawa](https://github.com/rebelot/kanagawa.nvim) | Tommaso Laurenzi | [MIT](../licenses/kanagawa.txt) | commit bb85e4bfc8d8 |
| [Tokyo Night](https://github.com/folke/tokyonight.nvim) | Folke Lemaitre; original theme by Enkia | [Apache-2.0, original MIT](../licenses/tokyo-night.txt) | commit 590951094a8f |
| [Radix Colors](https://github.com/radix-ui/colors) | Modulz and WorkOS | [MIT](../licenses/radix-colors.txt) | commit dbdb85470547 |
| [d3-scale-chromatic](https://github.com/d3/d3-scale-chromatic) | Mike Bostock | [ISC](../licenses/d3-scale-chromatic.txt) | npm 3.1.1 |
| [ColorBrewer schemes](https://github.com/axismaps/colorbrewer) | Cynthia Brewer, Mark Harrower, The Pennsylvania State University | [Apache-2.0 style](../licenses/colorbrewer.txt) | values from d3 3.1.1, licence at commit 7d135fc4e19e |

This product includes color specifications and designs developed by Cynthia Brewer (http://colorbrewer.org/). That sentence must stay with any copy of those schemes, and the name must not be used to promote what you build.

Left out: gruvbox, because we found no licence file. The continuous d3 scales (viridis, turbo and others) and Tableau 10 are also not here, because their origins need a separate check.

The light Nord arrangement is ours, built from Nord’s own sixteen colours. The names of these projects are used only to say where the colours come from.

## Every theme, measured

A pair is written as the front token and its ratio. Text needs 4.5.

<!-- table:start (written by scripts/build-themes.mjs) -->
| Theme | `data-theme` | Kind | Pairs that pass | Text pairs that fail, as published |
|---|---|---|---|---|
| Light | `daisy-light` | light | 12 of 18 | none |
| Dark | `daisy-dark` | dark | 13 of 18 | link 3.39, link-raised 3.59, on-primary 4.12 |
| Cupcake | `daisy-cupcake` | light | 8 of 18 | link 1.39, link-raised 1.24, on-danger 4.12 |
| Bumblebee | `daisy-bumblebee` | light | 8 of 18 | link 1.57, link-raised 1.44, on-danger 3.52 |
| Emerald | `daisy-emerald` | light | 7 of 18 | muted 3.75, link 1.98, muted-raised 3.42, link-raised 1.62 |
| Corporate | `daisy-corporate` | light | 8 of 18 | link 4.13, link-raised 3.37, on-primary 4.13, on-accent 3.66, on-success 3.29 |
| Synthwave | `daisy-synthwave` | dark | 14 of 18 | muted 3.63, muted-raised 3.65 |
| Retro | `daisy-retro` | light | 4 of 18 | muted 3.00, link 1.53, muted-raised 2.84, link-raised 1.37, on-accent 3.14, on-danger 3.32 |
| Cyberpunk | `daisy-cyberpunk` | light | 8 of 18 | link 2.38, link-raised 2.19 |
| Valentine | `daisy-valentine` | light | 7 of 18 | muted 2.53, link 3.35, muted-raised 2.42, link-raised 3.03, on-primary 3.66, on-danger 3.59 |
| Halloween | `daisy-halloween` | dark | 13 of 18 | muted 4.35, muted-raised 4.38 |
| Garden | `daisy-garden` | light | 7 of 18 | link 3.11, link-raised 2.54, on-primary 3.83, on-accent 4.48 |
| Forest | `daisy-forest` | dark | 14 of 18 | muted 4.23, muted-raised 4.29 |
| Aqua | `daisy-aqua` | dark | 14 of 18 | muted 3.87 |
| Lofi | `daisy-lofi` | light | 13 of 18 | none |
| Pastel | `daisy-pastel` | light | 5 of 18 | link 1.37, link-raised 1.31, on-accent 4.23, on-danger 3.33, on-success 3.61 |
| Fantasy | `daisy-fantasy` | light | 11 of 18 | muted-raised 4.14 |
| Wireframe | `daisy-wireframe` | light | 11 of 18 | link 1.48, link-raised 1.35 |
| Black | `daisy-black` | dark | 8 of 18 | muted 3.88, link 1.84, link-raised 1.61, on-success 3.91 |
| Luxury | `daisy-luxury` | dark | 12 of 18 | muted 3.41, muted-raised 3.44 |
| Dracula | `daisy-dracula` | dark | 16 of 18 | none |
| CMYK | `daisy-cmyk` | light | 10 of 18 | link 2.45, link-raised 2.11 |
| Autumn | `daisy-autumn` | light | 11 of 18 | on-danger 4.09 |
| Business | `daisy-business` | dark | 9 of 18 | muted 4.23, link 1.90, muted-raised 4.31, link-raised 1.98, on-danger 4.45 |
| Acid | `daisy-acid` | light | 10 of 18 | link 2.95, link-raised 2.70 |
| Lemonade | `daisy-lemonade` | light | 9 of 18 | link 3.71, link-raised 3.02 |
| Night | `daisy-night` | dark | 14 of 18 | muted 4.31, muted-raised 4.33 |
| Coffee | `daisy-coffee` | dark | 12 of 18 | muted 3.09, muted-raised 3.16 |
| Winter | `daisy-winter` | light | 9 of 18 | muted 3.20, muted-raised 3.10, link-raised 4.37, on-primary 3.62 |
| Dim | `daisy-dim` | dark | 14 of 18 | muted 3.66, muted-raised 3.86 |
| Nord | `daisy-nord` | light | 8 of 18 | muted 3.79, link 3.49, muted-raised 3.69, link-raised 3.30 |
| Sunset | `daisy-sunset` | dark | 14 of 18 | muted 3.62, muted-raised 3.64 |
| Caramel latte | `daisy-caramellatte` | light | 11 of 18 | muted 3.35, muted-raised 3.25, on-danger 3.52 |
| Abyss | `daisy-abyss` | dark | 14 of 18 | on-danger 3.69 |
| Silk | `daisy-silk` | light | 10 of 18 | muted 3.24, muted-raised 3.14, on-danger 4.27 |
| Latte | `catppuccin-latte` | light | 7 of 18 | muted 4.36, link 4.34, muted-raised 4.06, link-raised 4.03, on-accent 2.63, on-success 2.95 |
| Frappé | `catppuccin-frappe` | dark | 17 of 18 | none |
| Macchiato | `catppuccin-macchiato` | dark | 18 of 18 | none |
| Mocha | `catppuccin-mocha` | dark | 18 of 18 | none |
| Rosé Pine | `rose-pine-main` | dark | 17 of 18 | on-success 3.38 |
| Rosé Pine Moon | `rose-pine-moon` | dark | 15 of 18 | muted-raised 4.46, on-success 4.29 |
| Rosé Pine Dawn | `rose-pine-dawn` | light | 7 of 18 | muted 4.02, link 3.13, muted-raised 4.23, link-raised 3.29, on-primary 3.46, on-accent 2.05, on-danger 3.84 |
| Nord | `nord-polar` | dark | 14 of 18 | on-danger 3.05 |
| Nord on Snow Storm | `nord-snow` | light | 7 of 18 | link 3.49, link-raised 3.30, on-primary 3.49, on-danger 3.54 |
| Dracula | `dracula-classic` | dark | 15 of 18 | muted 3.02, muted-raised 1.94 |
| Alucard | `dracula-alucard` | light | 16 of 18 | muted-raised 3.74, link-raised 3.88 |
| Solarized Light | `solarized-light` | light | 4 of 18 | on-surface 4.12, muted 2.47, link 3.41, on-surface-raised 3.63, muted-raised 2.18, link-raised 3.00, on-primary 3.41, on-accent 2.97, on-danger 4.28, on-success 2.97 |
| Solarized Dark | `solarized-dark` | dark | 6 of 18 | muted 2.78, link 4.07, on-surface-raised 4.11, muted-raised 2.41, link-raised 3.53, on-primary 4.07, on-danger 3.24 |
| Everforest dark hard | `everforest-dark-hard` | dark | 16 of 18 | muted 4.24, muted-raised 3.70 |
| Everforest dark medium | `everforest-dark-medium` | dark | 15 of 18 | muted 3.84, muted-raised 3.33 |
| Everforest dark soft | `everforest-dark-soft` | dark | 12 of 18 | muted 3.46, muted-raised 2.99, link-raised 4.47, on-danger 4.10 |
| Everforest light hard | `everforest-light-hard` | light | 3 of 18 | muted 2.66, link 3.26, muted-raised 2.51, link-raised 3.08, on-primary 2.80, on-accent 2.58, on-danger 3.16, on-success 2.91 |
| Everforest light medium | `everforest-light-medium` | light | 2 of 18 | muted 2.55, link 3.12, muted-raised 2.40, link-raised 2.94, on-primary 2.69, on-accent 2.48, on-danger 3.03, on-success 2.79 |
| Everforest light soft | `everforest-light-soft` | light | 1 of 18 | muted 2.30, link 2.81, on-surface-raised 4.37, muted-raised 2.16, link-raised 2.64, on-primary 2.42, on-accent 2.23, on-danger 2.73, on-success 2.51 |
| Kanagawa Wave | `kanagawa-wave` | dark | 14 of 18 | muted 3.33, muted-raised 2.88 |
| Kanagawa Dragon | `kanagawa-dragon` | dark | 14 of 18 | muted 4.17, muted-raised 3.44 |
| Kanagawa Lotus | `kanagawa-lotus` | light | 6 of 18 | muted 2.93, link 2.69, muted-raised 2.51, link-raised 2.31, on-accent 2.03, on-danger 4.05, on-success 3.26 |
| Tokyo Night | `tokyo-night-night` | dark | 14 of 18 | muted 4.09, muted-raised 4.31 |
| Tokyo Night Storm | `tokyo-night-storm` | dark | 14 of 18 | muted 3.49, muted-raised 3.72 |
| Tokyo Night Moon | `tokyo-night-moon` | dark | 16 of 18 | muted 3.66, muted-raised 3.85 |
| Tokyo Night Day | `tokyo-night-day` | light | 3 of 18 | muted 3.71, link 4.26, on-surface-raised 3.98, muted-raised 3.27, link-raised 3.75, on-primary 2.42, on-accent 2.88, on-danger 2.34, on-success 3.15 |
<!-- table:end -->

## Practice

1. You are adding a help panel to a tool that uses Tokyo Night. Captions in `muted` are 4.09:1. What do you do? *Use the adjusted `#7a81aa`, or use the main text colour and make the caption smaller in importance by position. Do not leave it: captions are text.*
2. A map shows rainfall compared with the usual amount. Sequential or diverging? *Diverging, with the pale middle at “usual”. BrBG suits it, because brown for dry and green-blue for wet need no explaining.*
3. Why does the page say 12 of 18 for daisyUI Light although all its text passes? *The six other failures are two field borders and four chart colours. Text is readable. Fields need a stronger edge.*

## Checklist

- The licence file and credit travel with the colours.
- You looked at the row for your theme before choosing it.
- Adjusted values are marked as adjusted, so nobody believes they are the originals.
- Chart colours below 3:1 carry a direct label.
