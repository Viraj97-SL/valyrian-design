# Security

Please report problems through [private vulnerability reporting](https://github.com/Viraj97-SL/valyrian-design/security/advisories/new), not a public issue.

## What this plugin can do on your machine

- The skills are instructions. Your agent follows them with the permissions you gave it.
- `check.mjs` and `gates.mjs` read files in the paths you pass. They write nothing and use no network.
- `capture.mjs` opens the address or file you pass in a local Chromium, and that page loads whatever it normally loads. It writes screenshots and `report.json` to the output folder. It loads Playwright and axe-core from your project first, so run it only in projects you trust.
- The optional MCP server reads this repository's own guides at startup and serves them by id. It takes no paths or addresses.
- There are no hooks, background processes, telemetry or bundled binaries.
