import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ribbonOf, ribbonScale } from '../utils/ribbon.ts'

describe('ribbonOf', () => {
  it('off unless the deck asks', () => {
    for (const v of [undefined, null, false, 'false', ''])
      assert.equal(ribbonOf({ deck: v, layout: 'default' }), null)
  })
  it('true, a label, an object', () => {
    assert.deepEqual(ribbonOf({ deck: true, layout: 'default' }), { label: 'CONFIDENTIAL', company: '', position: 'top-right', labelScale: 1, companyScale: 1 })
    assert.equal(ribbonOf({ deck: '대외비', layout: 'default' })?.label, '대외비')
    assert.deepEqual(ribbonOf({ deck: { label: 'INTERNAL', company: 'ACME Corp', position: 'top-left' }, layout: 'default' }),
      { label: 'INTERNAL', company: 'ACME Corp', position: 'top-left', labelScale: 1, companyScale: 1 })
    assert.equal(ribbonOf({ deck: { position: 'middle' }, layout: 'default' })?.position, 'top-right')
  })
  it('a slide turns it off; the first slide can\'t (its frontmatter is the deck\'s)', () => {
    assert.equal(ribbonOf({ deck: true, own: false, layout: 'default' }), null)
    assert.equal(ribbonOf({ deck: true, own: 'false', layout: 'default' }), null)
    assert.notEqual(ribbonOf({ deck: true, own: true, layout: 'cover', isFirst: true }), null)
  })
  it('a slide of its own: on without the deck, its own label, true keeps the deck\'s', () => {
    assert.equal(ribbonOf({ own: true, layout: 'default' })?.label, 'CONFIDENTIAL')
    assert.equal(ribbonOf({ own: 'WIP', layout: 'default' })?.label, 'WIP')
    assert.equal(ribbonOf({ deck: { label: 'INTERNAL', company: 'ACME' }, own: true, layout: 'default' })?.company, 'ACME')
    assert.equal(ribbonOf({ deck: true, deckOn: 'openers', own: 'DRAFT', layout: 'default' })?.label, 'DRAFT')
  })
  it('openers only', () => {
    assert.equal(ribbonOf({ deck: true, deckOn: 'openers', layout: 'default' }), null)
    for (const l of ['cover', 'intro', 'section', 'end'])
      assert.notEqual(ribbonOf({ deck: true, deckOn: 'openers', layout: l }), null)
  })
})

describe('ribbonScale', () => {
  it('full size when it fits, smaller for long text, never below the minimum', () => {
    assert.equal(ribbonScale('CONFIDENTIAL', 13), 1)
    assert.equal(ribbonScale('STRICTLY CONFIDENTIAL', 13), 0.7)
    assert.equal(ribbonScale('STRICTLY CONF', 13), 1)
    assert.equal(ribbonScale('Slidev Theme Lab Platform', 22), 0.88)
    assert.equal(ribbonScale('X'.repeat(80), 22), 0.7)
    assert.equal(ribbonScale('', 22), 1)
  })
})
