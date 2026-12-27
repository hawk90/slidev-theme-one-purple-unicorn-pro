import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { followFiles, readDeckOrder } from '../utils/deck-order.ts'

describe('a deck of several files', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-order-'))
  after(() => fs.rmSync(dir, { recursive: true }))
  fs.writeFileSync(path.join(dir, 'slides.md'), '# One\n\n---\nhide: true\n---\n\n# Hidden\n\n---\nsrc: ./part.md\n---\n\n---\n\n# Last\n')
  fs.writeFileSync(path.join(dir, 'part.md'), '# Part A\n\n---\n\n# Part B\n')
  const order = await readDeckOrder(path.join(dir, 'slides.md'), dir)

  it('as they are shown', () => assert.deepEqual(order.shown.map(s => s.title), ['One', 'Part A', 'Part B', 'Last']))
  it('and their numbers, in the order Slidev goes through the files', () => {
    const at = followFiles(order)
    const seen = order.files.flatMap((slides) => {
      at.nextFile()
      return slides.map(() => { at.nextSlide(); return [at.slide.title, at.no] })
    })
    assert.deepEqual(seen, [['One', 1], ['Hidden', 0], [undefined, 0], ['Last', 4], ['Part A', 2], ['Part B', 3]])
  })
})
