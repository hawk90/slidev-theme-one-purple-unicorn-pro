import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { composing, deletingStates, typingStates } from '../utils/typing.ts'

describe('typing', () => {
  it('builds a syllable key by key', () => {
    assert.deepEqual(composing('한'), ['ㅎ', '하', '한'])
    assert.deepEqual(composing('닭'), ['ㄷ', '다', '달', '닭'])
    assert.deepEqual(composing('과'), ['ㄱ', '고', '과'])
    assert.deepEqual(composing('의'), ['ㅇ', '으', '의'])
    assert.deepEqual(composing('값'), ['ㄱ', '가', '갑', '값'])
    assert.deepEqual(composing('힣'), ['ㅎ', '히', '힣'])
  })
  it('types anything else at once', () => {
    for (const other of ['a', ' ', 'ㅋ', '漢', '👩‍💻']) assert.deepEqual(composing(other), [other])
  })
  it('ends with the text, and what is not typed yet keeps its room', () => {
    const states = typingStates('a 나')
    assert.deepEqual(states[0], { typed: '', rest: 'a 나' })
    assert.deepEqual(states.at(-2), { typed: 'a ㄴ', rest: '' })
    assert.deepEqual(states.at(-1), { typed: 'a 나', rest: '' })
  })
  it('takes back whole letters, down to nothing', () => {
    assert.deepEqual(deletingStates('a한').map(s => s.typed), ['a', ''])
  })
})
