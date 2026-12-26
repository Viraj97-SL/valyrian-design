# Contributing

A change to a skill changes how agents behave on other people's machines, so treat prose here like code.

## Setup

You need Node 20 or later. There is nothing to install.

```bash
npm test
```

## Rules

Edit `scripts/rules.data.mjs`, then run `npm run build:rules` and commit the generated files. Every rule needs:

- a source you opened, or an honest `access` value saying you did not
- a reason to break it, or "Never"
- a statement in your own words, not copied text

Style preferences are welcome as `convention`. They are not welcome dressed up as standards.

## What we cannot accept

- Screenshots, logos or brand fonts from other sites. Link to them and write your own note.
- Code from React Bits, Aceternity UI, GSAP, Shopify Polaris or Canva kits. Their licences restrict redistribution.
- Copies of a named brand's design.
- Invented numbers, quotes or test results.

New scripts must work without dependencies or network access of their own.
