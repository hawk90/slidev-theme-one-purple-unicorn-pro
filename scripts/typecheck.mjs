#!/usr/bin/env node
// Types of the theme's own files, .vue templates included (tsconfig.json).
// vue-tsc also reports on @slidev/client, which ships as .ts source and can't
// be skipped; those lines are left out.
//
//   npm run typecheck

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'

if (!fs.existsSync('example/node_modules/@slidev/client')) {
  console.error('typecheck: Slidev\'s types come from the example deck; run `npm install` in example/ first')
  process.exit(1)
}
const { stdout, stderr, status, error } = spawnSync('npx', ['--no-install', 'vue-tsc', '--noEmit', '--pretty', 'false'], { encoding: 'utf8' })
if (error) throw error
// an error and its indented detail lines
const reports = stdout.split(/\n(?=\S)/).filter(r => r.trim())
const own = reports.filter(r => !/^(example\/)?node_modules\//.test(r))
if (own.length || (status && !reports.length)) {
  console.error([...own, stderr.trim()].filter(Boolean).join('\n'))
  console.error(`\ntypecheck: ${own.length} error${own.length === 1 ? '' : 's'}`)
  process.exit(1)
}
