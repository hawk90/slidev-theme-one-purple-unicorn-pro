import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { behind, contrast, lowContrast, neededFor, parseColor, worst } from '../scripts/lib/contrast.mjs'

const box = (over = {}) => ({ color: 'rgba(0, 0, 0, 0)', image: 'none', clip: 'border-box', opacity: 1, covers: [], ...over })
const white = { r: 255, g: 255, b: 255, a: 1 }
const black = { r: 0, g: 0, b: 0, a: 1 }

describe('contrast', () => {
  it('reads rgb(), rgba() and color(srgb …)', () => {
    assert.deepEqual(parseColor('rgb(1, 2, 3)'), { r: 1, g: 2, b: 3, a: 1 })
    assert.deepEqual(parseColor('rgba(1, 2, 3, 0.5)'), { r: 1, g: 2, b: 3, a: 0.5 })
    assert.deepEqual(parseColor('color(srgb 1 0 0.2 / 0.5)'), { r: 255, g: 0, b: 51, a: 0.5 })
    assert.equal(parseColor('transparent'), null)
  })
  it('is 21:1 for black on white, 1:1 for a color on itself', () => {
    assert.equal(contrast(black, white), 21)
    assert.equal(contrast(white, white), 1)
  })
  it('large text needs 3:1', () =>
    assert.deepEqual([[24, 400], [18.66, 700], [18.66, 400], [16, 700]].map(([size, weight]) => neededFor({ size, weight })), [3, 3, 4.5, 4.5]))
  it('the worst color of a gradient decides', () => assert.equal(worst(white, [[black, white]], black).ratio, 1))
})

describe('what is behind a text', () => {
  it('stops at the first opaque box: what is under it does not count', () => {
    const under = behind([box({ opacity: 0.9 }), box({ color: 'rgb(0, 0, 0)' }), box({ opacity: 0.1, image: 'url("a.png")' })])
    assert.deepEqual(under, { layers: [[black]], opacity: 0.9 })
  })
  it('is unknown over a picture, a painted cover or clipped text', () => {
    assert.equal(behind([box({ image: 'url("a.png")' })]), null)
    assert.equal(behind([box({ clip: 'text' })]), null)
    assert.equal(behind([box({ covers: [{ color: 'rgb(1, 1, 1)', image: 'none' }] })]), null)
    assert.ok(behind([box({ covers: [{ color: 'rgba(0, 0, 0, 0)', image: 'none' }] })]))
  })
})

it('reports a text below its need, on the first opaque color outside the slide', () => {
  const text = { text: 'gray', color: 'rgb(200, 200, 200)', size: 16, weight: 400, boxes: [box()] }
  const page = (color: string) => ({ texts: [text], backdrop: ['rgba(0, 0, 0, 0)', color] })
  assert.deepEqual(lowContrast(page('rgb(255, 255, 255)')), [{ ratio: '1.67', need: 4.5, text: 'gray', fg: '#c8c8c8', bg: '#ffffff' }])
  assert.deepEqual(lowContrast(page('rgb(0, 0, 0)')), [])
  assert.deepEqual(lowContrast({ texts: [{ ...text, boxes: [box({ opacity: 0.5 })] }], backdrop: [] }), [], 'dimmed on purpose')
})
