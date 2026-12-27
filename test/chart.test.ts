import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { easingOf, fitLabels, linePath, niceDomain, niceScale, pointFractions, radarPoints, shortNumber, timeAtProgress, toSeries } from '../utils/chart.ts'

describe('chart helpers', () => {
  it('niceScale', () => {
    assert.deepEqual(niceScale(87), { top: 100, step: 20 })
    assert.deepEqual(niceScale(12.8), { top: 15, step: 5 })
    assert.deepEqual(niceScale(2039), { top: 2500, step: 500 })
    assert.deepEqual(niceScale(0), { top: 1, step: 0.25 })
  })
  it('niceDomain: as niceScale from 0, whole steps below it with negatives', () => {
    assert.deepEqual(niceDomain(0, 87), { bottom: 0, top: 100, step: 20 })
    assert.deepEqual(niceDomain(-30, 87), { bottom: -50, top: 100, step: 50 })
    assert.deepEqual(niceDomain(-12, 0), { bottom: -12.5, top: 0, step: 2.5 })
    for (const [min, max] of [[-1, 1000], [-0.3, 0.6], [-1000, 1], [-7, 7], [-99, 101], [-1e-3, 0]]) {
      const { bottom, top, step } = niceDomain(min, max)
      assert.ok(bottom <= min && top >= max - 1e-9 && (top - bottom) / step < 5.5, `${min}..${max}: ${bottom}..${top} by ${step}`)
    }
  })
  it('toSeries', () => {
    assert.deepEqual(toSeries([1, '2', 3]), [{ name: '', values: [1, 2, 3] }])
    assert.deepEqual(toSeries([{ name: 'a', values: [1], color: 'cyan' }]), [{ name: 'a', values: [1], color: 'cyan' }])
    assert.deepEqual(toSeries(undefined), [])
    assert.deepEqual(toSeries([3, null, 5]), [{ name: '', values: [3, Number.NaN, 5] }])
    assert.deepEqual(toSeries([{ values: [3, undefined, null] }])[0].values, [3, Number.NaN, Number.NaN])
  })
  it('radarPoints: clockwise from the top', () => {
    assert.deepEqual(radarPoints([1, 1, 1, 1], 1, 10), [[0, -10], [10, 0], [0, 10], [-10, 0]])
    assert.deepEqual(radarPoints([2, 0], 1, 10)[0], [0, -10])
  })
  it('shortNumber', () => {
    assert.deepEqual([12, 1200, 2500000, 3e9, 0.125].map(shortNumber), ['12', '1.2k', '2.5M', '3G', '0.125'])
    assert.deepEqual([1250, -1250, 0.0004, 0.1 + 0.2, 995, 999999, 0].map(shortNumber), ['1.25k', '-1.25k', '0.0004', '0.3', '995', '1M', '0'])
  })
})

describe('fitLabels', () => {
  it('leaves labels that fit', () => assert.deepEqual(fitLabels(['a', 'b'], 40, 10), ['a', 'b']))
  it('thins out a long list', () => {
    const shown = fitLabels(Array.from({ length: 12 }, (_, i) => `day ${i}`), 20, 10)
    assert.deepEqual(shown.map(Boolean), [true, false, false, true, false, false, true, false, false, true, false, false])
  })
  it('cuts long names in a short one, by their width', () => {
    assert.deepEqual(fitLabels(['abcdefghij', 'ab'], 36, 10), ['abcd…', 'ab'])
    assert.deepEqual(fitLabels(['가나다라마바', 'ab'], 36, 10), ['가나…', 'ab'])
    assert.deepEqual(fitLabels(['WWWW', 'ab'], 36, 10, t => t.length * 10), ['WW…', 'ab'])
  })
})

describe('line helpers', () => {
  it('linePath: straight, or a monotone curve through every point', () => {
    assert.equal(linePath([[0, 0], [10, 5], [20, 0]], false), 'M0,0L10,5L20,0')
    assert.equal(linePath([[0, 0], [10, 5]]), 'M0,0L10,5')
    assert.equal(linePath([]), '')
    assert.equal(linePath([[0, 0], [10, 5], [20, Number.NaN], [30, 5]]), 'M0,0L10,5M30,5')
    const p = linePath([[0, 10], [10, 0], [20, 0], [30, 10]])
    assert.match(p, /^M0,10C/)
    // the flat run stays flat: both control points of the middle segment at y = 0
    assert.match(p, /C13\.33,0 16\.67,0 20,0/)
  })
  it('linePath: no overshoot past a peak', () => {
    const p = linePath([[0, 50], [10, 0], [20, 50], [30, 48]])
    const ys = [...p.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => Number(m[2]))
    assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 50, p)
  })
  it('pointFractions', () => {
    assert.deepEqual(pointFractions([[0, 0], [3, 4], [6, 8]]), [0, 0.5, 1])
    assert.deepEqual(pointFractions([[1, 1]]), [0])
    assert.deepEqual(pointFractions([[0, 0], [3, 4], [6, Number.NaN], [9, 0], [12, 4]]), [0, 0.5, 0.5, 0.5, 1])
  })
  it('timeAtProgress', () => {
    assert.ok(Math.abs(timeAtProgress('linear', 0.3) - 0.3) < 1e-6)
    assert.ok(Math.abs(timeAtProgress('bogus', 0.3) - 0.3) < 1e-6)
    // an ease-out gets there early
    assert.ok(timeAtProgress('cubic-bezier(0.22, 1, 0.36, 1)', 0.5) < 0.2)
    assert.equal(timeAtProgress('ease', 0), 0)
    assert.ok(Math.abs(timeAtProgress('ease', 1) - 1) < 1e-6)
  })
  it('easingOf: the inverse of timeAtProgress', () => {
    const f = easingOf('cubic-bezier(0.22, 1, 0.36, 1)')
    assert.equal(f(0), 0)
    assert.equal(f(1), 1)
    for (const p of [0.2, 0.5, 0.9]) assert.ok(Math.abs(f(timeAtProgress('cubic-bezier(0.22, 1, 0.36, 1)', p)) - p) < 1e-4)
    assert.ok(Math.abs(easingOf('linear')(0.3) - 0.3) < 1e-6)
    assert.ok(Math.abs(easingOf(' ease-out ')(0.5) - easingOf('cubic-bezier(0, 0, 0.58, 1)')(0.5)) < 1e-9)
  })
})
