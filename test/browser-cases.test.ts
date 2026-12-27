import assert from 'node:assert/strict'
import fs from 'node:fs'
import { it } from 'node:test'
import { CASES } from './browser/cases.mjs'

it('every component has a case in the browser tests', () => {
  const components = fs.readdirSync('components').filter(f => f.endsWith('.vue')).map(f => f.slice(0, -4))
  assert.deepEqual(Object.keys(CASES).sort(), components.sort())
})
