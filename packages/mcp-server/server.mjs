#!/usr/bin/env node
// Read-only MCP server over stdio. No network, no writes, no paths or URLs from the client.
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import { readFileSync } from 'node:fs';
import { suggest } from '../cli/lib/suggest.mjs';
import { loadLibrary, search } from './library.mjs';

const library = loadLibrary();
const annotations = { readOnlyHint: true, openWorldHint: false };
const reply = (text) => ({ content: [{ type: 'text', text }] });
const fail = (text) => ({ ...reply(text), isError: true });
const json = (value) => reply(JSON.stringify(value, null, 2));

const TEXT = /\.(js|tsx|html|txt|json|css)$/;
const MIME = { webp: 'image/webp', woff2: 'font/woff2', bin: 'application/octet-stream' };
// Where to read a suggestion with get_design. Whole pages are stored as examples.
const fetchId = (r) => `${['piece', 'chart', 'theme', 'site'].includes(r.kind) ? r.kind : 'example'}/${r.id}`;

function createServer() {
  const server = new McpServer({ name: 'valyrian-design', version: '0.11.0' });

  server.registerTool('search_design', {
    description: 'Search handbook chapters, charts, themes, page patterns, complete working pages, templates and rules. Returns ids for get_design and get_rule. Start with the id "direction" when designing something new.',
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

  server.registerTool('list_pieces', {
    description: 'List the working pieces, optionally by category and tag, with the files each one has.',
    inputSchema: z.object({
      category: z.string().max(40).optional().describe('Button, 3D, Navigation, Card, Input, Loader, Text or Background'),
      tag: z.string().max(40).optional().describe('A tag such as "submit" or "chart"'),
    }),
    annotations,
  }, async ({ category, tag }) => {
    const pieces = [...library.items.values()].filter((i) => i.kind === 'piece'
      && (!category || i.category.toLowerCase() === category.toLowerCase())
      && (!tag || i.tags.some((t) => t.toLowerCase() === tag.toLowerCase())));
    if (!pieces.length) return fail(`No piece matches. Categories: ${[...new Set([...library.items.values()].filter((i) => i.kind === 'piece').map((i) => i.category))].join(', ')}`);
    return json(pieces.map((p) => ({ id: p.id, category: p.category, title: p.title, job: p.job, what: p.what, tags: p.tags, files: [...library.files.get(p.id).keys()] })));
  });

  server.registerTool('get_piece_file', {
    description: 'Get one source file of a piece, by the names list_pieces gives. To put a piece into a project, the valyrian-design add command is better: it also places three.js and licences.',
    inputSchema: z.object({ id: z.string().max(80).describe('A piece id, such as "wax-seal"'), file: z.string().max(80).describe('A file name from list_pieces') }),
    annotations,
  }, async ({ id, file }) => {
    // Both values are only ever used as map keys, never joined into a path.
    const path = library.files.get(id)?.get(file);
    if (!path) return fail(`No file "${file}" in a piece "${id}". Use list_pieces to see the names.`);
    if (TEXT.test(file)) return reply(readFileSync(path, 'utf8'));
    return { content: [{ type: 'resource', resource: { uri: `valyrian://pieces/${id}/${file}`, mimeType: MIME[file.split('.').pop()] ?? 'application/octet-stream', blob: readFileSync(path).toString('base64') } }] };
  });

  server.registerTool('list_charts', {
    description: 'List the finished charts with the question each answers, its data shape, when not to use it, and the files that adding it copies.',
    inputSchema: z.object({ query: z.string().max(80).optional().describe('Words from the question, such as "latency" or "threshold"') }),
    annotations,
  }, async ({ query }) => {
    const want = (query ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const charts = [...library.items.values()].filter((i) => i.kind === 'chart' && want.every((w) => `${i.id} ${i.title} ${i.job}`.toLowerCase().includes(w)));
    if (!charts.length) return fail('No chart matches. Call list_charts without a query to see them all.');
    return json(charts.map((c) => ({ id: c.id, title: c.title, question: c.job, data: c.data, notWhen: c.notWhen, sizeKb: c.sizeKb, files: [...library.chartSources.get(c.id).keys()] })));
  });

  server.registerTool('get_chart_file', {
    description: 'Get one source file of a chart, by the names list_charts gives. To put a chart into a project, the valyrian-design add command is better: it places shared code, fonts and licences together.',
    inputSchema: z.object({ id: z.string().max(80).describe('A chart id, such as "latency-heatmap"'), file: z.string().max(160).describe('A file name from list_charts') }),
    annotations,
  }, async ({ id, file }) => {
    // Both values are only ever used as map keys, never joined into a path.
    const data = library.chartSources.get(id)?.get(file);
    if (!data) return fail(`No file "${file}" in a chart "${id}". Use list_charts to see the names.`);
    if (TEXT.test(file) || /(LICENSE|NOTICE)$/.test(file)) return reply(data.toString('utf8'));
    return { content: [{ type: 'resource', resource: { uri: `valyrian://charts/${id}/${file}`, mimeType: MIME[file.split('.').pop()] ?? 'application/octet-stream', blob: data.toString('base64') } }] };
  });

  server.registerTool('suggest', {
    description: 'Suggest pieces, charts, themes and page templates for a trade and a task, with the reasons taken from their descriptions.',
    inputSchema: z.object({
      trade: z.string().min(2).max(100).describe('Who the site is for, such as "dentist" or "luxury hotel"'),
      task: z.string().min(2).max(200).describe('What it must do, such as "take a booking"'),
    }),
    annotations,
  }, async ({ trade, task }) => {
    const found = suggest(library.items, { trade, task });
    const withId = (list) => list.map((r) => ({ fetch: fetchId(r), title: r.title, category: r.category, about: r.about, reasons: r.reasons }));
    return json({ sites: withId(found.sites), pieces: withId(found.pieces), charts: withId(found.charts), templates: withId(found.templates), themes: withId(found.themes), note: found.note });
  });

  const prompt = (name, description, shape, text) => server.registerPrompt(name, { description, argsSchema: z.object(shape) },
    async (args) => ({ messages: [{ role: 'user', content: { type: 'text', text: text(args) } }] }));
  const arg = (describe) => z.string().min(1).max(200).describe(describe);

  prompt('build_page', 'Design and build a page for a trade.', { trade: arg('Who it is for'), goal: arg('What a visitor should be able to do') },
    ({ trade, goal }) => `Build a page for this trade: ${trade}. A visitor should be able to: ${goal}.\nFirst read get_design "direction". Then call suggest with that trade and goal. Show three directions before building. Start from the trade's own objects, not from a template's words, and label sample content as sample.`);
  prompt('add_piece', 'Add one piece to the current project.', { id: arg('A piece id'), framework: z.string().max(40).optional().describe('Next.js, Vite, Astro, Vue, Svelte or plain HTML') },
    ({ id, framework }) => `Add the "${id}" piece to this project${framework ? ` (${framework})` : ''}.\nRead get_design "piece/${id}". Run: npx github:Viraj97-SL/valyrian-design add ${id} --dry-run, check the file list, then run it without --dry-run. Use the snippet it prints, run valyrian-design doctor, and look at the page in a browser.`);
  prompt('apply_theme', 'Apply a theme to the current project.', { theme: arg('A theme id, or words about the subject') },
    ({ theme }) => `Apply a theme to this project: ${theme}.\nFind it with search_design, read get_design "theme/<id>", and copy its tokens into the project's own stylesheet. Change the accent to a colour the subject really owns, then check text contrast is at least 4.5:1 again.`);
  prompt('review_page', 'Review a page against the design rules.', { page: arg('A file path or a description of the page') },
    ({ page }) => `Review this page: ${page}.\nRead get_design "review". Check contrast, keyboard use, visible focus, reduced motion, and widths 320, 390, 768 and 1440. Cite each finding with get_rule. Say what you could not check.`);

  return server;
}

void serveStdio(createServer);
console.error('valyrian-design MCP server ready');
