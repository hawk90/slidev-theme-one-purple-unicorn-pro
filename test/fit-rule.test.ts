import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fitReserveOf, footerOf, ideOf, isFitted } from '../utils/fit-rule.ts'

const slide = (frontmatter: Record<string, unknown>) => ({ index: 3, frontmatter })

describe('isFitted', () => {
  it('the slide decides, then the deck', () => {
    assert.equal(isFitted(slide({ fit: true }), {}), true)
    assert.equal(isFitted(slide({}), { fit: true }), true)
    assert.equal(isFitted(slide({ fit: false }), { fit: true }), false)
    assert.equal(isFitted(slide({}), {}), false)
  })
  it('not with a zoom of its own, nor with the autofit addon', () => {
    assert.equal(isFitted(slide({ fit: true, zoom: 0.8 }), {}), false)
    assert.equal(isFitted(slide({ fit: true }), { addons: ['slidev-addon-autofit'] }), false)
  })
})

describe('what a slide shows along its bottom edge', () => {
  const deck = { title: 'Talk', footer: true }
  it('the footer: not on title slides, on media layouts only when the slide asks', () => {
    assert.equal(footerOf({}, deck, 'default')?.text, 'Talk')
    assert.equal(footerOf({}, deck, 'cover'), null)
    assert.equal(footerOf({}, deck, 'full-image'), null)
    assert.equal(footerOf({ footer: true }, deck, 'full-image')?.text, 'Talk')
    assert.equal(footerOf({ footer: false }, deck, 'default'), null)
  })
  it('the IDE chrome: a slide can turn it off, or on for itself', () => {
    assert.equal(ideOf({ ide: false }, { ide: true }), null)
    assert.ok(ideOf({ ide: true }, {}))
    assert.equal(ideOf({}, {}), null)
  })
  it('the IDE status bar takes the footer line\'s place', () => {
    assert.deepEqual([fitReserveOf({}, {}, true), fitReserveOf(null, {}, false), fitReserveOf(null, null, true), fitReserveOf(null, null, false)], [22, 28, 28, 0])
  })
})
