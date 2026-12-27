import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { placeNames, reel, rollsUp } from '../utils/rolling.ts'

describe('rolling digits', () => {
  it('names places from the decimal point, so ones stay ones as a number grows', () => {
    assert.deepEqual(placeNames('$98.5%'), ['before 1', '1', '0', '-1', '-2', 'after 1'])
    assert.deepEqual(placeNames('1,024'), ['4', '3', '2', '1', '0'])
    assert.deepEqual(placeNames('24'), ['1', '0'])
    assert.deepEqual(placeNames('약 3초'), ['before 2', 'before 1', '0', 'after 1'])
    assert.deepEqual(placeNames('n/a'), ['before 0', 'before 1', 'before 2'])
  })
  it('rolls up for more and down for less, through nine and zero', () => {
    assert.deepEqual(reel('8', '1', true), ['8', '9', '0', '1'])
    assert.deepEqual(reel('1', '8', false), ['1', '0', '9', '8'])
    assert.deepEqual(reel('4', '4', true), ['4'])
  })
  it('goes the way the digits do, also below zero', () => {
    assert.equal(rollsUp('98', '1,024'), true)
    assert.equal(rollsUp('-5', '-3'), false)
    assert.equal(rollsUp('-3', '-5'), true)
    assert.equal(rollsUp('-3', '5'), true)
  })
  it('starts a new column empty', () => {
    assert.deepEqual(reel(undefined, '3', true), ['', '1', '2', '3'])
    assert.deepEqual(reel(undefined, '0', true), ['', '0'])
  })
})
