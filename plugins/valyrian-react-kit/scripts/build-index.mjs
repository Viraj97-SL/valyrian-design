#!/usr/bin/env node
// Builds index.json from the files in components/ and scripts/metadata.json.
//   node scripts/build-index.mjs           write index.json
//   node scripts/build-index.mjs --check   verify the kit and that index.json is current
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const exists = (file) => fs.existsSync(path.join(root, file))
const check = process.argv.includes('--check')
const { sources, categoryTags, items } = JSON.parse(read('scripts/metadata.json'))
const problems = []
const fail = (where, what) => problems.push(`${where}: ${what}`)

const allFiles = fs
  .readdirSync(path.join(root, 'components'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(root, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'))
  .sort()

// Where one component lives. Blocks own a whole folder, everything else owns one file.
function filesOf(id, item) {
  const [source, name] = id.split('/')
  const main = item.file ?? `components/${source}/${name}.${source === 'hyperui' ? 'html' : 'tsx'}`
  const block = main.match(/^components\/[^/]+\/blocks\/[^/]+\//)?.[0]
  const files = block
    ? allFiles.filter((file) => file.startsWith(block) && !file.endsWith('.license'))
    : [main, ...(item.extraFiles ?? [])]
  return { main, files: [main, ...files.filter((file) => file !== main)] }
}

const owner = new Map()
for (const [id, item] of Object.entries(items)) {
  for (const file of filesOf(id, item).files) owner.set(file, id)
}

// Import aliases used by the upstream projects, mapped to files in this kit.
function toKitPath(spec, from) {
  let m
  if (spec.startsWith('.')) return path.posix.join(path.posix.dirname(from), spec)
  if ((m = spec.match(/^@\/registry\/new-york-v4\/blocks\/(.+)$/))) return `components/shadcn/blocks/${m[1]}`
  if ((m = spec.match(/^@\/registry\/new-york-v4\/(hooks|lib)\/(.+)$/))) return `components/shadcn/${m[1]}/${m[2]}`
  if ((m = spec.match(/^(?:@\/registry\/new-york-v4|@\/components|@repo\/shadcn-ui\/components)\/ui\/(.+)$/))) return `components/shadcn/${m[1]}`
  if (/^(@|@repo\/shadcn-ui)\/lib\/utils$/.test(spec)) return 'components/shadcn/lib/utils'
  if ((m = spec.match(/^@\/hooks\/(.+)$/))) return `components/motion-primitives/hooks/${m[1]}`
  if ((m = spec.match(/^@\/registry\/magicui\/(.+)$/))) return `components/magicui/${m[1]}`
  if ((m = spec.match(/^@\/registry\/default\/ui\/(.+)$/))) return `components/cult-ui/${m[1]}`
  return /^(@\/|~\/|#|@repo\/)/.test(spec) ? `unmapped:${spec}` : null
}
const resolveKit = (base) => ['', '.tsx', '.ts', '/index.tsx'].map((end) => base + end).find((file) => owner.has(file))
const packageName = (spec) => spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/')

function importsOf(file, text) {
  if (file.endsWith('.html')) {
    return [...text.matchAll(/cdn\.jsdelivr\.net\/npm\/((?:@[^/@"]+\/)?[^/@"]+)/g)].map((m) => m[1])
  }
  if (!/\.tsx?$/.test(file)) return []
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const out = []
  for (const m of code.matchAll(/^\s*(?:import|export)\s(?:[^'"`;]*?\sfrom\s+)?["']([^"']+)["']/gm)) out.push(m[1])
  for (const m of code.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1])
  return out
}

function cautionOf(item, text) {
  const notes = []
  if (item.look) notes.push(`Overused AI look (${item.look}). Skip it unless the idea needs it.`)
  const moves = /from "motion\/react"|from 'motion\/react'|useAnimationFrame|@keyframes|\binfinite\b|new Confetti|canvas-confetti|rough-notation|cobe/.test(text) || item.loops
  const reduced = /useReducedMotion|prefers-reduced-motion|motion-reduce:|motion-safe:/.test(text)
  if (moves && !reduced) notes.push('No reduced motion handling in the file. Add it.')
  if (item.loops) notes.push('Runs continuously without a full pause control. Add one if it lasts over five seconds.')
  if (item.note) notes.push(item.note)
  return notes.join(' ')
}

const title = (name) => {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ')
  return words[0].toUpperCase() + words.slice(1).toLowerCase()
}

const components = []
for (const [id, item] of Object.entries(items).sort(([a], [b]) => (a < b ? -1 : 1))) {
  const [source, name] = id.split('/')
  const { main, files } = filesOf(id, item)
  const npm = new Set(item.npm ?? [])
  const internal = new Set()
  let text = ''
  for (const file of files) {
    if (!exists(file)) { fail(id, `missing file ${file}`); continue }
    const body = read(file)
    text += body
    for (const spec of importsOf(file, body)) {
      const target = toKitPath(spec, file)
      if (target === null) {
        const pkg = packageName(spec)
        if (pkg !== 'react' && pkg !== 'react-dom') npm.add(pkg)
        continue
      }
      const hit = resolveKit(target)
      if (!hit) fail(id, `import ${spec} in ${file} is not in the kit`)
      else if (owner.get(hit) !== id) internal.add(owner.get(hit))
    }
  }
  if (!sources[source]) fail(id, `unknown source ${source}`)
  for (const key of ['category', 'use']) if (!item[key]) fail(id, `metadata has no ${key}`)
  if (npm.has('gsap')) fail(id, 'depends on gsap, which this kit does not allow')
  if (/<img[^>]+src="https?:|images\.unsplash|picsum\.photos|pravatar/.test(text)) fail(id, 'links to a remote photo')
  const caution = cautionOf(item, text)
  const tags = new Set([...name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().split('-').filter((t) => !/^\d+$/.test(t) && t.length > 1), ...(item.tags ?? []), ...(categoryTags[item.category] ?? [])])
  components.push({
    id,
    name: item.name ?? title(name),
    source,
    category: item.category,
    use: item.use,
    npm: [...npm].sort(),
    internal: [...internal].sort(),
    file: main,
    ...(files.length > 1 ? { files } : {}),
    ...(item.css ? { css: item.css } : {}),
    tags: [...tags],
    ...(caution ? { caution } : {}),
  })
}

const used = {}
for (const c of components) for (const p of c.npm) (used[c.source] ??= new Set()).add(p)
const publicSources = Object.fromEntries(
  Object.entries(sources).map(([key, { testedVersions, ...rest }]) => [
    key,
    { ...rest, upstreamVersions: Object.fromEntries(Object.entries(testedVersions).filter(([p]) => used[key]?.has(p))) },
  ]),
)
const head = JSON.stringify({ kit: 'valyrian-react-kit', count: components.length, sources: publicSources }, null, 2)
const output = `${head.slice(0, -2)},\n  "components": [\n${components.map((c) => '    ' + JSON.stringify(c)).join(',\n')}\n  ]\n}\n`

if (check) {
  for (const [key, source] of Object.entries(sources)) {
    if (!exists(source.licenceFile)) { fail(key, `missing ${source.licenceFile}`); continue }
    const licence = read(source.licenceFile)
    if (!licence.includes('Permission is hereby granted') || !licence.includes(source.copyright)) fail(key, 'licence text is not complete')
  }
  for (const file of allFiles) {
    if (file.endsWith('.license')) {
      if (!allFiles.includes(file.slice(0, -8))) fail(file, 'describes a file that is not here')
      continue
    }
    const key = file.split('/')[1]
    const source = sources[key]
    // JSON cannot hold a comment, so its header sits in a .license file next to it.
    const holder = file.endsWith('.json') ? `${file}.license` : file
    if (!source) fail(file, 'has no known source')
    else if (!exists(holder)) fail(file, 'has no header')
    else {
      const top = read(holder).slice(0, 900)
      const original = top.match(/Original path: (\S+)/)?.[1]
      if (!original || !top.includes(`${source.repo}/blob/${source.commit}/${original.split('/').map(encodeURIComponent).join('/')}`)) fail(file, 'header has no source link with the recorded commit')
      if (!top.includes(`Licence: ${source.licence}, ${source.copyright}`) || !top.includes(source.licenceFile)) fail(file, 'header has no licence line')
    }
    if (!owner.has(file) && !components.some((c) => c.css === file)) fail(file, 'is not listed in metadata.json')
  }
  const ids = new Set(components.map((c) => c.id))
  for (const c of components) {
    for (const dep of c.internal) if (!ids.has(dep)) fail(c.id, `internal dependency ${dep} does not exist`)
    if (c.css && !read(c.css).includes(`/* == ${c.id.split('/')[1]} == */`)) fail(c.id, `no section in ${c.css}`)
  }
  if (!exists('index.json') || read('index.json') !== output) fail('index.json', 'is out of date, run node scripts/build-index.mjs')
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`${problems.length} problem(s)`)
  process.exit(1)
}
if (!check) fs.writeFileSync(path.join(root, 'index.json'), output)
console.log(`${check ? 'Checked' : 'Wrote'} ${components.length} components from ${Object.keys(sources).length} sources.`)
