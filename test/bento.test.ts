import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { areaOf, bentoOf } from '../utils/bento.ts'

/** The areas without what the names get in front */
const names = (areas: string) => areas.replaceAll('cell-', '')

describe('bentoOf', () => {
  it('takes the picture of the grid as it is drawn, a list or a block of text', () => {
    const wanted = { areas: '"cell-big cell-big cell-stat" "cell-big cell-big cell-code"', columns: 3, rows: 2, warning: undefined }
    assert.deepEqual(bentoOf(['big big stat', 'big big  code'], ['big', 'stat', 'code']), wanted)
    assert.deepEqual(bentoOf('big big stat\nbig big code\n', ['big', 'stat', 'code']), wanted)
  })
  it('lays the slots out evenly without one', () => {
    assert.equal(names(bentoOf(undefined, ['a', 'b']).areas), '"a a b b"')
    assert.equal(names(bentoOf(undefined, ['a', 'b', 'c', 'd']).areas), '"a b c" "d d d"')
    assert.equal(names(bentoOf(undefined, ['a', 'b', 'c', 'd', 'e']).areas), '"a a b b c c" "d d d e e e"')
    assert.equal(bentoOf(undefined, []).rows, 0)
  })
  it('says what is wrong, and still shows every slot', () => {
    assert.match(bentoOf(['a a', 'b'], ['a', 'b']).warning!, /as many words/)
    assert.match(bentoOf(['a b', 'b a'], ['a', 'b']).warning!, /rectangle/)
    const missing = bentoOf(['a a'], ['a', 'b'])
    assert.match(missing.warning!, /::b::/)
    assert.equal(names(missing.areas), '"a a" "b b"')
    assert.match(bentoOf(['a c'], ['a']).warning!, /c has no/)
  })
  it('takes any word for a name, also what CSS has its own meaning for', () => {
    assert.equal(bentoOf(['1st auto'], ['1st', 'auto']).areas, '"cell-1st cell-auto"')
    assert.equal(areaOf('한눈:에'), 'cell-한눈_에')
  })
  it('leaves a dot empty', () => {
    assert.equal(bentoOf(['a .', '. b'], ['a', 'b']).warning, undefined)
  })
})
