# Working on this repository

- Users install `plugins/valyrian-design/` and, if they want it, `plugins/valyrian-react-kit/`. Keep research, tests and examples outside it.
- `SKILL.md` files use only the open Agent Skills fields: name, description, license, compatibility, metadata, allowed-tools. Extra fields break claude.ai uploads.
- Never edit `references/rules.md` or `research/rules.json` by hand. Edit `scripts/rules.data.mjs` and run `npm run build:rules`.
- Never state a figure from a source that was not opened. Mark the rule `extract` and leave the figure out.
- Files in `plugins/valyrian-react-kit/components/` are copies. Do not edit them; update from upstream, keep the header, and run its `scripts/build-index.mjs --check`.
- No screenshots, logos, brand fonts or restricted code from others. See CONTRIBUTING.md.
- New demos need the `valyrian:` metadata comment, then `npm run build:showcase` and `npm run build:thumbs -- <id>`.
- After changing a piece, run `npm run build:registry`. A piece that cannot start empty needs a `sample` in its `piece.json`.
- The version lives in `plugin.json`, all `SKILL.md` files, `integrations/spec-kit/extension.yml`, `packages/mcp-server` and CHANGELOG.md. Change them together.
- Before committing: `npm test`, `npm run check:rules`, `npm run check:showcase`, `claude plugin validate --strict .`
