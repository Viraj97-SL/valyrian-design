# Research

## Rules

[`rules.json`](rules.json) is the machine-readable rule set. It is generated from [`scripts/rules.data.mjs`](../scripts/rules.data.mjs), and the skills ship the same content as Markdown.

Each rule records how strong its evidence is and **how the source was read**:

| `access` | Meaning |
|---|---|
| `opened` | The source file itself was read |
| `derived` | Follows from an opened source; the note shows how |
| `house` | Our own default, with no outside authority claimed |
| `extract` | Only a search extract was read. No figure is quoted from it. Help wanted: open the source and confirm |

## Common claims that do not hold up

| Claim | What we found |
|---|---|
| "60:30:10 is proven" | A decorating convention. We found no study testing it |
| "The golden ratio makes websites beautiful" | [One study](https://aisel.aisnet.org/amcis2013/HumanComputerInteraction/GeneralPresentations/12) (read as an extract) did not support it for web pages |
| "WCAG requires 44px targets" | Level AA asks for [24 by 24 CSS px](https://github.com/w3c/wcag/blob/main/guidelines/sc/22/target-size-minimum.html). 44px is a good aim for touch |
| "WCAG requires line height 1.5" | It requires that nothing breaks [if the reader sets it](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/text-spacing.html) |
| "Pausing on hover makes a marquee accessible" | A stop that lasts only while the user stays on it [does not count](https://github.com/w3c/wcag/blob/main/understanding/20/pause-stop-hide.html) |
| "White space raises comprehension by 20%" | We could not trace a source. Do not repeat it |

## Neighbouring projects

Checked 26 December 2026. We would rather point you to these than repeat them.

| Project | Go there for |
|---|---|
| [Impeccable](https://github.com/pbakaus/impeccable) | A deep command set and detector for improving existing interfaces |
| [genjutsu](https://github.com/AThevon/genjutsu) | Motion proposals you approve by watching them |
| [GOATED UI](https://github.com/flash-hero/GOATED-UI-SKILL) | Hundreds of type-checked effect recipes |
| [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | A searchable database of styles |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | Motion craft with reasons |
| [taste-test](https://github.com/dylantarre/taste-test) | Comparing design skills side by side |

What we add: design files that a spec can cite, and rules that show their evidence. That judgement comes from reading READMEs and entry files, not every line of each project.
