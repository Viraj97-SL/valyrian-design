#!/usr/bin/env node
// Read-only MCP server over stdio. No network, no writes, no paths or URLs from the client.
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import { loadLibrary, search } from './library.mjs';

const library = loadLibrary();
const annotations = { readOnlyHint: true, openWorldHint: false };
const reply = (text) => ({ content: [{ type: 'text', text }] });
const fail = (text) => ({ ...reply(text), isError: true });

function createServer() {
  const server = new McpServer({ name: 'valyrian-design', version: '0.2.0' });

  server.registerTool('search_design', {
    description: 'Search handbook chapters, themes, page patterns, complete working pages, templates and rules. Returns ids for get_design and get_rule. Start with the id "direction" when designing something new.',
    inputSchema: z.object({ query: z.string().min(2).max(200).describe('Plain words, such as "scrollytelling on phones" or "contrast"') }),
    annotations,
  }, async ({ query }) => {
    const hits = search(library, query);
    return reply(hits.length ? hits.map((h) => `${h.id} [${h.kind}] ${h.title}`).join('\n') : `Nothing found. Available: ${[...library.guides.keys()].join(', ')}`);
  });

  server.registerTool('get_design', {
    description: 'Get one guide, pattern, working example or template by its id. Ids that start with "example/" return a full HTML page, which is long.',
    inputSchema: z.object({ id: z.string().max(80).describe('An id from search_design, such as "patterns/marquee"') }),
    annotations,
  }, async ({ id }) => {
    const item = library.guides.get(id);
    return item ? reply(item.text) : fail(`No item "${id}". Use search_design to find ids.`);
  });

  server.registerTool('get_rule', {
    description: 'Get one design rule with its evidence, source, and when to break it.',
    inputSchema: z.object({ id: z.string().max(80).describe('A rule id, such as "motion.pause"') }),
    annotations,
  }, async ({ id }) => {
    const rule = library.rules.get(id);
    return rule ? reply(JSON.stringify(rule, null, 2)) : fail(`No rule "${id}". Use search_design to find ids.`);
  });

  return server;
}

void serveStdio(createServer);
console.error('valyrian-design MCP server ready');
