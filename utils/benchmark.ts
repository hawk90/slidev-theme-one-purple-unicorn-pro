// <Benchmark> rows: bar lengths, the winner, and each result against the
// baseline (the first).

import { toNumber } from './number.ts'

export interface BenchmarkRow { label: string, share: number, winner: boolean, text: string, ratio: string }

/** Three digits, without trailing zeros */
function fmt(n: number) {
  if (Math.abs(n) < 1) return String(Number(n.toPrecision(3)))
  const decimals = Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2
  return n.toFixed(decimals).replace(/\.0+$|(\.\d*?)0+$/, '$1')
}

const isValid = (v: number) => Number.isFinite(v) && v > 0

export function benchmarkRows(results: { label: string, value: number }[], lowerIsBetter = true, unit = ''): BenchmarkRow[] {
  const values = results.map(r => toNumber(r.value))
  const valid = values.filter(isValid)
  if (!valid.length) return results.map(({ label }) => ({ label, share: 0, winner: false, text: '', ratio: '' }))
  const max = Math.max(...valid)
  const best = lowerIsBetter ? Math.min(...valid) : max
  const base = values[0]
  // how many times better than the baseline: base / v for times, v / base for rates
  const ratio = (v: number) => (isValid(base) ? `${fmt(lowerIsBetter ? base / v : v / base)}×` : '')
  return results.map(({ label }, i) => {
    const v = values[i]
    const first = i === 0 ? 'base' : undefined
    if (!isValid(v)) return { label, share: 0, winner: false, text: '—', ratio: first ?? '' }
    return {
      label,
      share: v / max,
      winner: v === best && valid.length > 1,
      text: unit ? `${fmt(v)} ${unit}` : fmt(v),
      ratio: first ?? ratio(v),
    }
  })
}
