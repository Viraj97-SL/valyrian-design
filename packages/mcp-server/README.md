# MCP server

For tools that support MCP but cannot read skills. If yours can use the plugin, prefer that: skills load only when needed and include the review scripts.

| Tool | Returns |
|---|---|
| `search_design` | Matching ids across guides, patterns, examples, templates and rules |
| `get_design` | One guide, pattern, example or template |
| `get_rule` | One rule with evidence, source and exceptions |
| `list_pieces` | Pieces, filtered by category or tag, with their file names |
| `get_piece_file` | One source file of a piece, from an exact list |
| `list_charts` | Charts with the question each answers, data shape and file names |
| `get_chart_file` | One source file of a chart, from an exact list |
| `suggest` | Pieces, charts, themes and templates for a trade and a task, with reasons from their descriptions |

It also offers four prompts: `build_page`, `add_piece`, `apply_theme` and `review_page`.

It is read-only and runs on your machine over stdio. Ids and file names are looked up in lists made at startup, so a request cannot reach other files or addresses. It shares its catalogue with the [command-line tool](../cli/README.md), so keep the clone whole.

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
