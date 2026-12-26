# What would make this the most useful open design repo for coding agents

Research date: 26 December 2026.

**The short answer.** Our pieces aim higher on material and light than anything described in the other projects' READMEs and skill files. That is a judgement from text: nobody looked at their demos. We lose on three things: people cannot see our work without cloning, an agent cannot easily put one piece into a real project, and nothing checks automatically that a finished page looks and runs as intended.

## How to read this

- Project pages were fetched through a web reading tool that returns a text reading of each page. Demo images, videos and most scripts were **not** viewed or run.
- Stars are as each page showed them on 26 December 2026. They were not checked a second way.
- Licences are as the page or licence file showed them. Check the licence file before reusing anything. Nothing was copied for this report.
- Claims about what a project's tools do come from its own files, and are not verified.
- Not reachable or not opened: `ui.shadcn.com` (did not resolve), so the shadcn MCP tool names are unverified.

## 1. Projects

| Project | What it does better than us | Licence | Stars |
|---|---|---|---|
| [anthropics/skills, frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | One short file: names the generic AI tells, then plan, check against the brief, build, critique | Apache-2.0 (in the skill folder) | 212.5k |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | A local ranked search over its data, design system saved with page overrides, token export, installer for many agents | MIT | 172.9k |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | A large set of ready DESIGN.md files, each with preview pages, named after what people want to resemble | MIT | 146.8k |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | Render scripts the agent reads back, a logged draw so sites do not converge, a Stop hook, example images in the README | MIT | 133.9k |
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | [Registry format](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/registry/registry-item-json.mdx) and CLI: search, view, dry run, diff, add. Its [skill](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md) tells the agent never to guess | MIT | 131.7k |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | A detector with no model in it (CLI, CI output, edit hook), named commands, live variants in the browser, before and after images | Apache-2.0 | 131.3k |
| [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | Tiered hard gates, render lint at several widths, a fresh reviewer, a check that a redesign lost no links or fields, a credited photo library | MIT (photos keep their own) | 72.9k |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | Many narrow skills. Decision tables for whether, how and how long to animate | MIT | 68.4k |
| [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | Published on npm, skills shipped with the tools, install lines for several agents | BSD-3-Clause | 64.8k |
| [DavidHDev/react-bits](https://github.com/DavidHDev/react-bits) | One command per component in four flavours, [selection table](https://github.com/DavidHDev/react-bits/blob/main/skills/react-bits/SKILL.md) keyed to what is needed | MIT + Commons Clause (not plain open source) | 55.1k |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) | A tiny audit skill with pinned rules and file:line findings | MIT (README) | 36.4k |
| [google-labs-code/design.md](https://github.com/google-labs-code/design.md) | The format we use, with its own `lint`, `diff` and `export` | Apache-2.0 | 30.3k |
| [magicuidesign/magicui](https://github.com/magicuidesign/magicui) | A standard registry, an agent skill, `llms.txt` and an MCP server | MIT | 24.6k |
| [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | Official scroll pitfalls and clean-up rules, straight from the library's makers | MIT | 20.5k |
| [21st-dev/magic-mcp](https://github.com/21st-dev/magic-mcp) | Hosted search and fetch server, one setup command | ISC | 7.3k |
| [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) | Model and texture compression chain with a validator, pinned versions, removed-API notes | MIT | 5.7k |
| [moh4696/open-3d-skills](https://github.com/moh4696/open-3d-skills) | A browser gate for frame time, draw calls, blank canvas and reduced motion, a starter with quality tiers | MIT | 880 |
| [qualixar/brief2motion](https://github.com/qualixar/brief2motion) | Budgets on a slowed, emulated phone, a report that ties each "done when" line to evidence | MIT | 15 |

Our repo showed 0 stars, no description and no homepage through the GitHub API on the same day. Popularity is not quality: the last two rows are small and have some of the best checks.

## 2. The twelve things we lack, most valuable first

Ranked by how much each changes a finished site or whether anyone gets that far. Effort: small is about a day or less, medium a few days, large a week or more. These are rough guesses.

### 1. Photographed starting points
- **Who:** anyone asking for a whole site.
- **Evidence:** [`workshop/SITES.md`](../SITES.md) says the 31 templates "look like drawings". Hallmark and taste-skill lead their READMEs with finished sites.
- **Effort:** large. Already planned in SITES.md; this ranks it first.
- **Accept when:** three sites under `design-templates/assets/sites/` pass the SITES.md bar, the owner accepts their screenshots by eye, and `design-templates/SKILL.md` offers them before the flat pages.

### 2. A public live demo and moving previews
- **Who:** every adopter deciding in one minute.
- **Evidence:** the README shows stills and asks for a clone. The GitHub API reported no Pages site, although `index.html` and `.nojekyll` are already at the root.
- **Effort:** small.
- **Accept when:** a public address plays every piece and film on a phone, the README's first screen links it and shows one short moving preview, and the repo has a description and topics.

### 3. A page gate that judges the page as a visitor meets it
- **Who:** every agent build.
- **Evidence:** `capture.mjs` takes full-page shots, but `design-cinema` asks for shots at seven scroll positions. It does not time frames, weigh the page, or notice a blank canvas. open-3d-skills and brief2motion describe such gates.
- **Effort:** medium.
- **Accept when:** `capture.mjs` also saves scroll-position and first-second shots, reports frame time under CPU slowdown, total weight, blank canvases and requests to other hosts, and fails a fixture page that breaks each one.

### 4. One command to add one piece, that works in a React app
- **Who:** developers with an existing project.
- **Evidence:** today they copy a folder plus `_shared`. None of the 53 `.tsx` files under `design-pieces/assets` starts with `'use client'`, so importing one into a Next.js App Router server component should fail (not tested). The shadcn skill shows `add owner/repo/item` for GitHub registries.
- **Effort:** medium. A generated `registry.json`, the directive, and `three` as a package dependency rather than the vendored copy (about 730 KB).
- **Accept when:** in a fresh Next.js app, one command adds `wax-seal`, `next build` passes, and the piece presses, with three.js bundled once. CI repeats it.

### 5. Theming a piece from the project's tokens
- **Who:** anyone putting a piece on their own site.
- **Evidence:** a simple search found a stage or background colour option in only 6 of 53 pieces (balloon-words, ceramic-card, clay-loader, marble-bars, terrazzo-tabs, zip-reveal). Check the others by hand. An object on the wrong coloured stage looks pasted on.
- **Effort:** medium to large (baked light may not survive a colour change).
- **Accept when:** every piece either takes a stage colour (or transparent) or says in `piece.json` that it cannot, with screenshots on a light and a dark page.

### 6. Product pictures from the user's own subject
- **Who:** clients with no photographs, and agents with no Blender experience.
- **Evidence:** `design-cinema` gives one scene for a sword. Its `film.md` says renders take hours of computer time. There is no reusable studio.
- **Effort:** large.
- **Accept when:** one script takes a model file or a simple preset (bottle, box, slab, cup) plus two colours and writes hero, macro and phone WebP images that the owner accepts by eye.

### 7. Asset preparation scripts
- **Who:** clients with their own photographs, models or footage.
- **Evidence:** we give an ffmpeg line and no script for responsive WebP, crops or model compression. threejs-skills documents a full model chain.
- **Effort:** small for pictures and frames, medium with models.
- **Accept when:** a folder of large photographs becomes desktop and phone WebP files with a `<picture>` snippet and sizes, and a test fails above a set budget.

### 8. A picker: job, cost and fit
- **Who:** agents choosing among 53 pieces and 67 patterns.
- **Evidence:** the pieces table describes how each looks, not when to use it or what it costs. `size_kb` is in `piece.json` but not in the table. react-bits and ui-ux-pro-max route by need.
- **Effort:** small.
- **Accept when:** asking for "progress, light page, under 200 KB of own files" returns a short correct list from a script, and the skill shows the job table first.

### 9. Memory so two builds do not look alike
- **Who:** anyone building a second site.
- **Evidence:** hallmark and taste-skill keep a log of earlier layout choices. Our rejected history is exactly sameness and flatness.
- **Effort:** small.
- **Accept when:** `design-direction` records layout, type and palette per project, and two runs on similar briefs do not repeat all three.

### 10. A safe path for redesigning an existing page
- **Who:** most working developers, who have a site already.
- **Evidence:** `design-direction` has no row for "make this look better". hallmark checks that links, fields and headings survive.
- **Effort:** medium.
- **Accept when:** a script lists links, form fields and headings before and after, and fails a fixture where one was dropped.

### 11. Install and discovery beyond a clone
- **Who:** users of agents other than Claude Code, and MCP-only tools.
- **Evidence:** the README says other agents are untested. The MCP package is `private`, reads from the repo root so it cannot be published as it stands, and returns a piece's prompt and a link, not its source.
- **Effort:** medium.
- **Accept when:** `npx` starts the server with no clone, `get_design piece/wax-seal` returns the source files, and two other agents have a tested install line.

### 12. Proof that results are better
- **Who:** sceptical adopters, and us.
- **Evidence:** one win, one loss, one voter who owns the project, on version 0.1.0 ([`evals/README.md`](../../evals/README.md)).
- **Effort:** medium, mostly finding voters.
- **Accept when:** at least three briefs, three runs a side and five voters who are not the owner, with both pages shown beside the result, losses included.

## 3. Popular, but we should not copy it

- **Brand look-alike DESIGN.md sets.** They point an agent at another company's look. Our rule is no real brands and nothing copied.
- **Bigger counts** (styles, palettes, components). We already have more material than an agent reads. One excellent thing beats three fair ones.
- **A large command vocabulary.** It suits a tool people type into daily. Plain requests should keep working.
- **Many copies of the plugin, one per agent folder.** It drifts. Keep one source and test the installs.
- **A hosted server, accounts, telemetry or a paid tier.** Our server is local and read-only, which is a safety point worth keeping.
- **Always-on edit hooks by default.** They cost time and surprise people. Offer one, off unless chosen.
- **Code or components under Commons Clause** (react-bits). It restricts selling, so it does not belong in our MIT kit.
- **A default animation library.** Use what the project has. Name GSAP's official skill as a neighbour for scroll work.
- **Spinning effect galleries** (glows, beams, gradient text). They are the look we were rejected for.

## 4. Five weaknesses in our own skill files

### W1. `design-cinema/SKILL.md`: the trigger is too wide and there is no cost check
"or says a page looks flat, cheap or like a cartoon" can turn a small complaint into hours of rendering. Nothing says what to do without Blender.

- In `description`, replace that clause with: `or asks for a film-like page. Not for fixing one flat-looking page: use design-review first.`
- Add above "Work in this order":
  > **Check first.** A film needs footage, or Blender and hours of computer time, and about 4 to 5 MB per version. Say this and get a yes. Without either, use one still photograph or one piece from `design-pieces`, and say which you chose.

### W2. `design-pieces/SKILL.md`: long, and no decision help
About 16,000 characters, mostly 53 sensory descriptions. The agent reads all of it and still has no cost or fit guidance. Move the generated table to `references/catalogue.md` (the build script would need to follow) and put this in its place:

> | Job | Start with |
> |---|---|
> | Submit or confirm | `wax-seal`; `obsidian-hold` for hold to confirm |
> | On or off | `wood-toggle`; `lantern` for light and dark |
> | Tabs | `terrazzo-tabs`, `grimoire-tabs`, `moon-phases` |
> | Site navigation | `drawer-nav`, `compass-nav`, `keyring` |
> | Progress | `espresso-pour`, `clay-loader`, `frost-thaw`, `ember-ring`, `potion` |
> | Value or split | `studio-fader`, `balance-scales` |
> | Search, signature, code, timer | `glass-search`, `quill-ink`, `rune-dial`, `hourglass` |
> | A small chart | `marble-bars`, `enamel-line` |
>
> Before choosing, check `size_kb` in `piece.json` and add three.js (about 730 KB) where the piece imports it. If the object does not belong to the subject, or the stage colour cannot match the page, use a plain control.

### W3. `design-templates/SKILL.md`: invites shipping pages we call drawings
The description says "Use this skill when the user wants a whole page or site quickly", and the body says "Study them for structure and finish".

- Replace the second sentence of the body with: `Use them for structure, states and phone layout, not for looks. They have no photography. Before showing one to a client, give it real pictures or a piece, or say plainly that it is a layout draft.`

### W4. `design-patterns/SKILL.md`: overlaps pieces, cinema and review
Its description claims "3D objects", "canvas and WebGL backgrounds", "Apple-style scroll sequences" and "looks like a template", which also belong to `design-pieces`, `design-cinema` and `design-review`.

- Replace the last sentence of `description` with: `Use this skill when a page needs one of these as a flat, lightweight page part, or when an existing one is janky or breaks on phones. For a photoreal object use design-pieces, for a rendered scroll film use design-cinema, and to judge a page that looks generic use design-review.`

### W5. `design-direction/SKILL.md`: no route for "make my site look better"
The table covers new work, a new page, a firm direction and skipping. A vague request about an existing page may start all six gates and stop to ask for a choice. Add this row:

> | An existing page "looks generic" or "needs to look better" | Run `design-review` first. Fix its findings in the current look. Start the gates only if the verdict is **rethink** or the user wants a new direction |

## Suggested order

2 and 8 are small and can go now. Then 3 and 4. 1 is the biggest visible gain and is already planned. Fix W1, W3, W4 and W5 in one pass, then run the trigger phrases past a fresh agent to see which skill it picks. That test has not been done here.
