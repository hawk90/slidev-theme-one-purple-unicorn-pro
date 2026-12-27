import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { artOf, contour } from '../utils/bg-art.ts'

describe('bg-art', () => {
  it('draws a level of a round hill as one closed ring', () => {
    const lines = contour((x, y) => Math.hypot(x - 50, y - 50), 30, 7, 100, 100)
    assert.equal(lines.length, 1)
    const [ring] = lines
    assert.ok(Math.hypot(ring[0][0] - ring.at(-1)![0], ring[0][1] - ring.at(-1)![1]) < 0.2)
    for (const [x, y] of ring) assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - 30) < 0.6)
  })
  it('draws a slope as one line from edge to edge', () => {
    const [line, ...more] = contour(x => x, 33, 10, 100, 100)
    assert.equal(more.length, 0)
    assert.deepEqual(line.map(p => p[1]).sort((a, b) => a - b), [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
  })
  it('is made once, small enough to put in a style, and only for drawn patterns', () => {
    for (const pattern of ['contours', 'halftone']) {
      assert.equal(artOf(pattern), artOf(pattern))
      assert.ok(artOf(pattern)!.length < 200_000, `${pattern}: ${artOf(pattern)!.length}`)
    }
    assert.equal(artOf('mesh'), undefined)
  })
})
