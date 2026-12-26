# Valyrian React Kit

298 ready components for React, Tailwind CSS and plain HTML, copied from six MIT licensed projects and indexed so an agent can find the right one quickly.

## Install

```text
/plugin install valyrian-react-kit --marketplace Viraj97-SL/valyrian-design
```

## What was checked

On 26 December 2026 all 270 TypeScript files were type-checked in strict mode with React 19 and the versions in `index.json`. 262 passed. The other eight, all from Motion Primitives, have small type mismatches, and their `caution` says how to fix each one. `kibo/table` passes with TanStack Table 8, not 9. The components were not rendered or tested in a browser.

## What is inside

| Folder | Items | Taken from |
| --- | --- | --- |
| `components/shadcn/` | 88 | [shadcn/ui](https://github.com/shadcn-ui/ui): primitives, charts, sign-in, sidebar and dashboard blocks |
| `components/hyperui/` | 72 | [HyperUI](https://github.com/markmead/hyperui): HTML sections for marketing sites and apps |
| `components/magicui/` | 50 | [Magic UI](https://github.com/magicuidesign/magicui): text, background and motion effects |
| `components/kibo/` | 33 | [Kibo UI](https://github.com/haydenbleasel/kibo): kanban, gantt, dropzone, tables and media |
| `components/motion-primitives/` | 29 | [Motion Primitives](https://github.com/ibelick/motion-primitives): motion building blocks |
| `components/cult-ui/` | 26 | [Cult UI](https://github.com/nolly-studio/cult-ui): cards, panels, polls and onboarding |

- `index.json` lists every component with its use, packages, files and cautions.
- `skills/react-kit/` tells the agent how to choose, install and restyle them.
- `licenses/` holds the full licence of each project.

## Search it

```bash
node scripts/find.mjs pricing
node scripts/find.mjs --show kibo/kanban
```

## Credits and thanks

This kit exists because these people share their work. Thank you to shadcn and the shadcn/ui contributors, the Magic UI team and contributors, ibelick, Jordan Gilliam and Nolly Studio, Hayden Bleasel and shadcnblocks, and Mark Mead. If a component helps you, please star the original project.

Each file starts with a comment naming its source, commit and licence. The code below that comment is unchanged. `components/magicui/theme.css` is the one exception: it is converted from the animation settings in Magic UI's registry file.

## What was left out

- Files with brand logos, photos or fonts, and HTML that loads remote photos
- Components whose credits point to outside work with an unclear licence
- Components that Cult UI marks as moved from its paid product
- Anything that needs GSAP, plus demos, tests and near-duplicates

React Bits, Aceternity UI, Animate UI and Origin UI are not used here.

## Known limits

- The components were checked for licences and imports. They were not type-checked or rendered here.
- Several effects lack reduced motion handling or a pause control. The index says which.
- Sample text, names and figures inside the components are placeholders.

## Update

Add the file with its header, describe it in `scripts/metadata.json`, then run:

```bash
node scripts/build-index.mjs
node scripts/build-index.mjs --check
```

Our own files are MIT. See [LICENSE](LICENSE).
