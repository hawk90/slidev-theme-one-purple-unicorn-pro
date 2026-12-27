import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { dashesUpTo, parseDashes } from '../utils/draw-on.ts'

/** Whether the stroke shows at `s`, as SVG lays a dash array out */
function shows(list: number[], offset: number, s: number) {
  const period = list.reduce((a, b) => a + b, 0)
  let at = (s + offset) % period
  for (let i = 0; ; i++) {
    if (at < list[i]) return i % 2 === 0
    at -= list[i]
  }
}

describe('draw-on', () => {
  it('parseDashes', () => {
    assert.deepEqual(parseDashes('none'), [])
    assert.deepEqual(parseDashes('5px, 3px'), [5, 3])
    assert.deepEqual(parseDashes('4'), [4, 4])
    assert.deepEqual(parseDashes('0 0'), [])
    assert.deepEqual(parseDashes('5%, 2px'), [])
  })
  it('a solid stroke: one dash', () => {
    assert.deepEqual(dashesUpTo(30, 100), [30, 101])
    assert.deepEqual(dashesUpTo(0, 100), [0, 101])
  })
  it('dashes stay where they will be, up to the length and not past it', () => {
    for (const [dashes, offset] of [[[5, 3], 0], [[5, 3], 6], [[1, 2, 6, 2], 4.5]] as [number[], number][]) {
      for (const length of [0.5, 6, 8, 37.25, 100]) {
        const list = dashesUpTo(length, 100, dashes, offset)
        assert.equal(list.length % 2, 0)
        for (let s = 0.1; s < 100; s += 0.7)
          assert.equal(shows(list, offset, s), s < length && shows(dashes, offset, s), `${dashes} +${offset}, ${length} at ${s}`)
      }
    }
  })
  it('a pattern too fine to list is drawn solid', () => {
    assert.deepEqual(dashesUpTo(50, 1e6, [0.1, 0.1]), [50, 1e6 + 1])
  })
})
