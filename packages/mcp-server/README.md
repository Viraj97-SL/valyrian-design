# MCP server

For tools that support MCP but cannot read skills. If yours can use the plugin, prefer that: skills load only when needed and include the review scripts.

| Tool | Returns |
|---|---|
| `search_design` | Matching ids across guides, patterns, examples, templates and rules |
| `get_design` | One guide, pattern, example or template |
| `get_rule` | One rule with evidence, source and exceptions |

It is read-only and runs on your machine over stdio. Content is loaded at startup and looked up by id, so a request cannot reach files or addresses.

It is not on npm yet. Run it from a clone:

```bash
git clone https://github.com/Viraj97-SL/valyrian-design.git
```

```bash
npm ci --prefix valyrian-design/packages/mcp-server
```

Then add it to your client, for example Claude Code, with the full path:

```bash
claude mcp add valyrian-design -- node /full/path/to/valyrian-design/packages/mcp-server/server.mjs
```
