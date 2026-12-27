#!/usr/bin/env node
// Everything that is checked before a commit (.githooks/pre-commit), at the
// same time: ESLint, Stylelint, types, unit tests, that layouts.json and
// llms.txt are up to date, and the example deck's components and props.
// Prints only what failed.
//
//   npm run lint [-- --fix]     # --fix: what ESLint and Stylelint can repair

import { spawn } from 'node:child_process'

const fix = process.argv.includes('--fix') ? ['--fix'] : []
const CHECKS = {
  eslint: ['npx', ['--no-install', 'eslint', '--max-warnings', '0', ...fix, '.']],
  stylelint: ['npx', ['--no-install', 'stylelint', '--max-warnings', '0', ...fix, 'styles.css', 'styles/**/*.css', '{components,layouts}/**/*.vue', '*.vue']],
  typecheck: ['node', ['scripts/typecheck.mjs']],
  test: ['node', ['--test', '--test-reporter=dot', 'test/*.test.ts']],
  manifest: ['node', ['scripts/gen-manifest.mjs', '--check']],
  example: ['node', ['bin/lint.mjs', 'example/slides.md', '--strict']],
}

const run = (name, [cmd, args]) => new Promise((resolve) => {
  let out = ''
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: process.stdout.isTTY ? '1' : '0' } })
  p.stdout.on('data', (d) => { out += d })
  p.stderr.on('data', (d) => { out += d })
  p.on('error', e => resolve({ name, ok: false, out: String(e) }))
  p.on('close', code => resolve({ name, ok: code === 0, out }))
})

const results = await Promise.all(Object.entries(CHECKS).map(([name, c]) => run(name, c)))
for (const r of results.filter(r => !r.ok)) console.error(`\n── ${r.name} ──\n${r.out.trim()}`)
console.log(results.map(r => `${r.ok ? '✔' : '✖'} ${r.name}`).join('  '))
process.exit(results.every(r => r.ok) ? 0 : 1)
