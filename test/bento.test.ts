import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { bentoOf } from '../utils/bento.ts'

describe('bentoOf', () => {
  it('takes the picture of the grid as it is drawn, a list or a block of text', () => {
    const wanted = { areas: '"big big stat" "big big code"', columns: 3, rows: 2, warning: undefined }
    assert.deepEqual(bentoOf(['big big stat', 'big big  code'], ['big', 'stat', 'code']), wanted)
    assert.deepEqual(bentoOf('big big stat\nbig big code\n', ['big', 'stat', 'code']), wanted)
  })
  it('lays the slots out evenly without one', () => {
    assert.equal(bentoOf(undefined, ['a', 'b']).areas, '"a a b b"')
    assert.equal(bentoOf(undefined, ['a', 'b', 'c', 'd']).areas, '"a b c" "d d d"')
    assert.equal(bentoOf(undefined, ['a', 'b', 'c', 'd', 'e']).areas, '"a a b b c c" "d d d e e e"')
    assert.equal(bentoOf(undefined, []).rows, 0)
  })
  it('says what is wrong, and still shows every slot', () => {
    assert.match(bentoOf(['a a', 'b'], ['a', 'b']).warning!, /as many words/)
    assert.match(bentoOf(['a b', 'b a'], ['a', 'b']).warning!, /rectangle/)
    const missing = bentoOf(['a a'], ['a', 'b'])
    assert.match(missing.warning!, /::b::/)
    assert.equal(missing.areas, '"a a" "b b"')
    assert.match(bentoOf(['a c'], ['a']).warning!, /c has no/)
  })
  it('leaves a dot empty', () => {
    assert.equal(bentoOf(['a .', '. b'], ['a', 'b']).warning, undefined)
  })
})
