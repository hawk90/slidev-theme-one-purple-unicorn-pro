import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { hasAutofitAddon, shrink } from '../utils/autofit.ts'

describe('shrink', () => {
  /** A content `height` tall in a room of 500 */
  const shrunk = (height: number) => {
    let scale = 1
    const result = shrink(() => height * scale > 500, (s) => { scale = s })
    assert.equal(scale, result) // left at what it says
    return result
  }
  it('the largest scale that fits, whatever is a pixel more or less', () => {
    assert.equal(shrunk(501), 0.99)
    assert.equal(shrunk(627), 0.79)
    assert.equal(shrunk(633), 0.78)
    assert.equal(shrunk(1000), 0.5)
  })
  it('the floor when nothing fits', () => assert.equal(shrunk(9000), 0.42))
})

describe('hasAutofitAddon', () => {
  it('the addon by its names', () => {
    assert.ok(hasAutofitAddon(['slidev-addon-autofit']))
    assert.ok(hasAutofitAddon(['autofit']))
    assert.ok(!hasAutofitAddon(['slidev-addon-qrcode']))
    assert.ok(!hasAutofitAddon(undefined))
  })
})
