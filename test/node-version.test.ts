import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

test('.node-version is the Node that devEngines asks for', () => {
  const { version } = JSON.parse(read('package.json')).devEngines.runtime
  assert.equal(`^${read('.node-version').trim()}`, version)
})
