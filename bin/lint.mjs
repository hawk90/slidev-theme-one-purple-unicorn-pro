#!/usr/bin/env node
// Lint a deck against the theme's contract (layouts.json):
//
//   npx one-purple-unicorn-lint [slides.md] [--json] [--strict]
//
// Unknown layouts and missing required props are errors (exit code 1);
// near-miss frontmatter keys, component attributes and component names are
// warnings (--strict: errors too). It reads the slides as they are shown, those
// of other files (`src:`) too, and the components/ folder next to the deck for
// the deck's own components.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { load } from '@slidev/parser/fs'
import { lintSlides } from './lint-core.mjs'

const args = process.argv.slice(2)
const file = path.resolve(args.find(a => !a.startsWith('--')) ?? 'slides.md')
const json = args.includes('--json')
if (!fs.existsSync(file)) {
  console.error(`[lint] no such deck: ${file}`)
  process.exit(2)
}

const here = path.dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(here, '..', 'layouts.json'), 'utf8'))

const root = path.dirname(file)
const { slides: shown } = await load({ userRoot: root, roots: [] }, file) // no roots: without the deck's setup
const slides = shown.map((s, i) => ({ no: i + 1, frontmatter: s.frontmatter, content: s.content }))
const components = path.join(root, 'components')
const own = new Set(fs.existsSync(components)
  ? fs.readdirSync(components, { recursive: true }).filter(f => f.endsWith('.vue')).map(f => path.basename(f, '.vue'))
  : [])

const problems = lintSlides(slides, manifest, own)
if (json) console.log(JSON.stringify(problems, null, 2))
else {
  for (const p of problems) console.log(`${path.relative(root, shown[p.no - 1].source.filepath)} slide ${p.no}: ${p.level}: ${p.message}`)
  const errors = problems.filter(p => p.level === 'error').length
  console.log(`[lint] ${errors} errors, ${problems.length - errors} warnings in ${slides.length} slides`)
}
process.exit(problems.some(p => p.level === 'error' || args.includes('--strict')) ? 1 : 0)
