import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { themedOption } from '../utils/echart-option.ts'

const ease = (t: number) => t
const theme = { color: ['#111'], text: 'T', line: 'L', font: 'F', slow: 1200, base: 400, ease }

describe('themedOption', () => {
  it('a pie gets no axes', () => {
    const o = themedOption({ series: [{ type: 'pie' }] }, theme)
    assert.equal('xAxis' in o, false)
    assert.equal(o.series[0].animationDuration, 1200)
    assert.equal(o.series[0].label.color, 'T')
  })
  it('one axis or a list; its own values win', () => {
    const o = themedOption({ xAxis: { axisLabel: { color: 'mine' } }, yAxis: [{}, { min: 1 }] }, theme)
    assert.deepEqual(o.xAxis.axisLabel, { color: 'mine' })
    assert.equal(o.yAxis[1].min, 1)
    assert.equal(o.yAxis[1].axisLine.lineStyle.color, 'L')
  })
  it("the option's timing reaches the series, a series' own wins", () => {
    const o = themedOption({ animationDuration: 5, series: [{}, { animationDuration: 9 }] }, theme)
    assert.deepEqual(o.series.map((s: { animationDuration: number }) => s.animationDuration), [5, 9])
  })
  it('a label inside its shape keeps ECharts\' contrast', () =>
    assert.equal('color' in themedOption({ series: { label: { position: 'inside' } } }, theme).series.label, false))
  it('leaves the given option alone', () => {
    const given = { xAxis: {}, series: [{}] }
    themedOption(given, theme)
    assert.deepEqual(given, { xAxis: {}, series: [{}] })
  })
})
