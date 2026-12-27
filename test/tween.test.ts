import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { between } from '../utils/number.ts'

describe('between', () => {
  it('goes from one list to the other and ends exactly on it', () => {
    assert.deepEqual(between([0, 10], [10, 0], 0.5), [5, 5])
    assert.deepEqual(between([0.1], [0.3], 1), [0.3])
  })
  it('a value that was no number is taken at once', () => {
    assert.deepEqual(between([Number.NaN], [4], 0.2), [4])
  })
})
