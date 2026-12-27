import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { partsOf, placesOf, wordsOf } from '../utils/phrases.ts'

describe('phrases', () => {
  it('finds the next one after the last, so a word said twice is two places', () => {
    assert.deepEqual(placesOf('재고, 바꾸고, 재고', ['재고', '바꾸고', '재고']), [[0, 2], [4, 7], [9, 11]])
  })
  it('goes back for one that comes earlier, and has no place for one that is not there', () => {
    assert.deepEqual(placesOf('one two', ['two', 'one', 'three', '']), [[4, 7], [0, 3], null, null])
  })
  it('cuts the text at every start and end, overlaps too, and loses nothing', () => {
    const text = 'measure then change'
    const parts = partsOf(text, placesOf(text, ['measure then', 'then change']))
    assert.equal(parts.map(p => p.text).join(''), text)
    assert.deepEqual(partsOf(text, [[0, 12], [8, 19]]).map(p => p.text), ['measure ', 'then', ' change'])
  })
  it('takes the words where no phrases are named', () => {
    assert.deepEqual(wordsOf(' 한 단어씩  now '), ['한', '단어씩', 'now'])
  })
})
