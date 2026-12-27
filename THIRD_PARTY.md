# Third-party material

`design-pieces/assets/_shared/` holds [three.js](https://github.com/mrdoob/three.js) r187 (MIT), bundled and minified, with its licence beside it. Pieces that draw letters include fonts such as EB Garamond under the SIL Open Font License, with the licence in the piece folder. The paper globe's coastlines come from [Natural Earth](https://www.naturalearthdata.com) (public domain), read through `world-atlas` (ISC). Everything else in the `valyrian-design` plugin, including every picture, was made for it. Its open themes and chart ramps use colour values from daisyUI, Catppuccin, Rosé Pine, Nord, Dracula, Solarized, Everforest, Kanagawa, Tokyo Night, Radix Colors, d3-scale-chromatic and ColorBrewer. Versions and changes are listed in `design-library/references/open-themes.md`, and full licence texts are in `design-library/licenses/`.

This product includes color specifications and designs developed by Cynthia Brewer (http://colorbrewer.org/).

The separate `valyrian-react-kit` plugin holds 298 components copied under the MIT licence from [shadcn/ui](https://github.com/shadcn-ui/ui), [Magic UI](https://github.com/magicuidesign/magicui), [Motion Primitives](https://github.com/ibelick/motion-primitives), [Cult UI](https://github.com/nolly-studio/cult-ui), [Kibo UI](https://github.com/haydenbleasel/kibo) and [HyperUI](https://github.com/markmead/hyperui). Every file names its source, commit and licence, and the full texts are in `plugins/valyrian-react-kit/licenses/`. Our thanks to their authors.

`design-charts/assets/_vendor/` holds tree-shaken builds of [Apache ECharts](https://github.com/apache/echarts) 6.1.0 (Apache-2.0) with zrender 6.1.0 (BSD-3-Clause), and parts of [D3](https://github.com/d3/d3) (ISC), each with its licence and notice beside it.

`design-library/fonts/` holds 93 font families from [google/fonts](https://github.com/google/fonts), each under the SIL Open Font License 1.1 with its licence file beside it. The files are subsets converted to WOFF2: Latin, plus Sinhala and Tamil for those two families. None of the families included declares a Reserved Font Name. If you copy a font, copy its licence file too.

`examples/` includes fonts from [google/fonts](https://github.com/google/fonts), each under the SIL Open Font License 1.1 with its licence file beside it: Archivo, Big Shoulders, Bodoni Moda, Familjen Grotesk, Figtree, Gloock, Hanken Grotesk, Literata, Sofia Sans, Winky Sans and Ysabeau.

`assets/DESIGN.md` in the design-direction skill is our own template. It follows the structure of the [DESIGN.md format](https://github.com/google-labs-code/design.md) by Google (Apache-2.0).

The MCP server depends on `@modelcontextprotocol/server` (Apache-2.0) and `zod` (MIT), installed from npm.

Standards, guidelines and other projects are linked and described in our own words. Playwright and axe-core are used if you have them, and are not distributed here.

This is an independent project. Company, product and project names belong to their owners and are used only to identify them.
