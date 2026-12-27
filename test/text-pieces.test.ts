import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { otherGlyph, stepFor } from '../utils/text-in.ts'
import type { Glyph, Unit } from '../utils/text-pieces.ts'
import { letters, piecesOf } from '../utils/text-pieces.ts'

const plain = {} as Element
const bold = {} as Element
/** A text as the browser lays it out, ten wide a letter; "|" is where a line wraps */
function laid(text: string, from: (i: number) => Element = () => plain): Glyph[] {
  let x = 0
  let y = 0
  return letters(text).flatMap((letter, i) => {
    if (letter === '|') { x = 0; y += 20; return [] }
    return [{ text: letter, x: (x += 10) - 10, y, w: 10, h: 16, from: from(i) }]
  })
}
const texts = (glyphs: Glyph[], unit: Unit) => piecesOf(glyphs, unit).map(p => `${p.order}:${p.text}`)

describe('piecesOf', () => {
  it('keeps syllables, joined emoji and accents whole', () => {
    assert.deepEqual(letters('한글👩‍💻é'), ['한', '글', '👩‍💻', 'é'])
  })
  it('makes letters, words and lines', () => {
    const glyphs = laid('공유 메모리 |to one')
    assert.deepEqual(texts(glyphs, 'letter'), ['0:공', '1:유', '2:메', '3:모', '4:리', '5:t', '6:o', '7:o', '8:n', '9:e'])
    assert.deepEqual(texts(glyphs, 'word'), ['0:공유', '1:메모리', '2:to', '3:one'])
    assert.deepEqual(texts(glyphs, 'line'), ['0:공유 메모리', '1:to one'])
  })
  it('gives each piece the width of its letters', () => {
    assert.deepEqual(piecesOf(laid('ab cde'), 'word').map(p => [p.x, p.w]), [[0, 20], [30, 30]])
  })
  it('splits a word where its style changes, in the same turn', () => {
    assert.deepEqual(texts(laid('굵게는', i => i < 2 ? bold : plain), 'word'), ['0:굵게', '0:는'])
  })
  it('splits a word a line break runs through', () => {
    assert.deepEqual(texts(laid('메모|리'), 'word'), ['0:메모', '1:리'])
  })
  it('keeps what is not text in one piece, in its word', () => {
    const [a, b] = laid('a은')
    assert.deepEqual(texts([{ ...a, text: '', whole: true }, b], 'word'), ['0:', '0:은'])
  })
  it('has nothing to show for spaces', () => {
    assert.deepEqual(piecesOf(laid('  '), 'letter'), [])
  })
})

describe('text-in', () => {
  it('decodes a letter through its own kind, the same way each time', () => {
    for (let tick = 0; tick < 20; tick++) {
      assert.match(otherGlyph('한', 3, tick)!, /[가-힣]/)
      assert.match(otherGlyph('7', 3, tick)!, /\d/)
      assert.match(otherGlyph('Q', 3, tick)!, /[A-Z]/)
      assert.equal(otherGlyph('q', 3, tick), otherGlyph('q', 3, tick))
    }
    assert.equal(otherGlyph('.', 0, 0), null)
  })
  it('goes faster where the text is long', () => {
    assert.equal(stepFor(60, 5), 60)
    assert.equal(stepFor(60, 101), 12)
  })
})
