import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// The browser drops a misspelt variable or @keyframes name without a word
const root = new URL('../', import.meta.url)
const files = ['components', 'layouts', 'styles', 'utils', 'setup', '.'].flatMap(dir =>
  readdirSync(new URL(`${dir}/`, root), { recursive: dir !== '.', encoding: 'utf8' })
    .filter(f => /\.(vue|css|ts)$/.test(f)).map(f => `${dir}/${f}`))
const sources = files.map(f => [f, readFileSync(new URL(f, root), 'utf8').replace(/\/\*[^]*?\*\/|<!--[^]*?-->|^\s*\/\/.*$/gm, '')])
const all = sources.map(s => s[1]).join('\n')
const names = (re: RegExp) => new Set([...all.matchAll(re)].map(m => m[1]))

test('each var(--x) without a fallback is set somewhere', () => {
  const set = names(/(--[\w-]+)['"`]?\s*(?::|,\s*[^)\s])/g)
  const unknown = sources.flatMap(([f, text]) => [...text.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
    .filter(m => !set.has(m[1]) && !m[1].startsWith('--slidev-')).map(m => `${f}: ${m[1]}`))
  assert.deepEqual([...new Set(unknown)], [])
})

test('each animation has its @keyframes', () => {
  const frames = names(/@keyframes\s+([\w-]+)/g)
  const WORDS = /^(none|infinite|both|forwards|backwards|normal|reverse|alternate|alternate-reverse|running|paused|linear|ease|ease-in|ease-out|ease-in-out|important|inherit|initial|unset|step-start|step-end)$/
  const unknown = sources.filter(([f]) => !f.endsWith('.ts')).flatMap(([f, text]) => [...text.matchAll(/[\s;{]animation(?:-name)?:\s*([^;}]+)/g)]
    .flatMap(m => m[1].replace(/[\w-]+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, ' ').match(/(?<![\w.-])[a-z][\w-]*/gi) ?? [])
    .filter(w => !WORDS.test(w) && !frames.has(w)).map(w => `${f}: ${w}`))
  assert.deepEqual([...new Set(unknown)], [])
})
