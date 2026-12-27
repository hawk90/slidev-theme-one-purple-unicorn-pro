import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { syllableStrokes, write, writeWords } from '../utils/handwriting.ts'

const numbers = (path: string) => path.match(/-?[\d.]+/g)!.map(Number)
const count = (letter: string) => syllableStrokes(letter)!.length

describe('handwriting', () => {
  it('writes a syllable in as many strokes as a pen does', () => {
    const taught = { 가: 3, 니: 2, 다: 4, 리: 4, 마: 5, 배: 7, 소: 4, 우: 3, 자: 4, 초: 5, 크: 3, 토: 5, 피: 5, 하: 5, 한: 6, 닭: 8, 값: 9, 왜: 6, 의: 3, 꽃: 7, 쌓: 9 }
    for (const [letter, strokes] of Object.entries(taught)) assert.equal(count(letter), strokes, letter)
  })
  it('has strokes for every syllable, all inside the square', () => {
    for (let code = 0xAC00; code <= 0xD7A3; code++) {
      const strokes = syllableStrokes(String.fromCharCode(code))!
      assert.ok(strokes.length >= 2)
      for (const n of strokes.flatMap(numbers)) assert.ok(n >= -4 && n <= 104, `${String.fromCharCode(code)}: ${n}`)
    }
  })
  it('starts with the initial: top left before bottom right', () => {
    const [first, , , , , last] = syllableStrokes('한')!
    assert.ok(numbers(first)[1] < numbers(last)[1])
  })
  it('has strokes for ASCII letters and digits', () => {
    for (const letter of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') assert.ok(write(letter, 0).strokes.length, letter)
  })
  it('leaves what it cannot write as type', () => {
    assert.deepEqual(write('漢', 0), { strokes: [], advance: 96, typed: '漢' })
  })
  it('writes the same text the same way, but no two letters quite alike', () => {
    assert.deepEqual(writeWords('가가'), writeWords('가가'))
    const [a, b] = writeWords('가가')[0].letters
    assert.notDeepEqual(a.strokes, b.strokes)
  })
})
