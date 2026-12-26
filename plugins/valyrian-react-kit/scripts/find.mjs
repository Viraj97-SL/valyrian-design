#!/usr/bin/env node
// Search index.json without loading it into the conversation.
//   node scripts/find.mjs pricing              search ids, names, uses, tags and categories
//   node scripts/find.mjs --category forms     list one category
//   node scripts/find.mjs --safe background    leave out items that carry a caution
//   node scripts/find.mjs --show kibo/kanban   every file and package that one item needs
import fs from 'node:fs'

const { components, sources } = JSON.parse(fs.readFileSync(new URL('../index.json', import.meta.url), 'utf8'))
const args = process.argv.slice(2)
const take = (flag) => {
  const at = args.indexOf(flag)
  return at < 0 ? undefined : args.splice(at, 2)[1]
}
const show = take('--show')
const category = take('--category')
const safe = args.includes('--safe')
const words = args.filter((a) => a !== '--safe').map((a) => a.toLowerCase())

if (show) {
  const byId = new Map(components.map((c) => [c.id, c]))
  if (!byId.has(show)) {
    console.error(`No component called ${show}`)
    process.exit(1)
  }
  const wanted = new Map()
  const visit = (id) => {
    if (wanted.has(id)) return
    wanted.set(id, byId.get(id))
    byId.get(id).internal.forEach(visit)
  }
  visit(show)
  const versions = new Map()
  for (const c of wanted.values()) {
    for (const p of c.npm) versions.set(p, new Set([...(versions.get(p) ?? []), sources[c.source].upstreamVersions[p] ?? 'version not recorded']))
  }
  const c = wanted.get(show)
  console.log(`${c.id}: ${c.use}`)
  if (c.caution) console.log(`Caution: ${c.caution}`)
  console.log('\nFiles')
  for (const item of wanted.values()) for (const file of item.files ?? [item.file]) console.log(`  ${file}`)
  for (const item of wanted.values()) if (item.css) console.log(`  ${item.css}, section "${item.id.split('/')[1]}"`)
  console.log('\nnpm packages, with the version each source uses')
  for (const [p, v] of [...versions].sort()) console.log(`  ${p}  ${[...v].join(' and ')}`)
} else {
  const hits = components.filter((c) => {
    const text = [c.id, c.name, c.use, c.category, ...c.tags].join(' ').toLowerCase()
    return (!category || c.category === category) && (!safe || !c.caution) && words.every((w) => text.includes(w))
  })
  for (const c of hits) console.log(`${c.id}  [${c.category}]  ${c.use}${c.caution ? '  (caution)' : ''}`)
  console.log(`${hits.length} of ${components.length}`)
}
