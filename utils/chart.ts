// Scales and shapes for the dependency-free charts (Chart.vue, Radar.vue).

import { colorValue } from './colors.ts'

/** A "nice" upper bound and tick step for values up to `max` (1, 2, 2.5, 5 × 10ⁿ) */
export function niceScale(max: number, ticks = 4): { top: number, step: number } {
  if (!(max > 0)) return { top: 1, step: 0.25 }
  const mag = 10 ** Math.floor(Math.log10(max / ticks))
  // the smallest round step that needs at most ticks + 1 steps
  const step = [1, 2, 2.5, 5, 10, 20].map(m => m * mag).find(s => Math.ceil(max / s) <= ticks + 1)!
  return { top: Math.ceil(max / step) * step, step }
}

/**
 * The axis for values from `min` to `max`, 0 always on it: as niceScale, and
 * below 0 by whole steps when there are negative values.
 */
export function niceDomain(min: number, max: number, ticks = 4): { bottom: number, top: number, step: number } {
  if (!(min < 0)) return { bottom: 0, ...niceScale(max, ticks) }
  const up = Math.max(0, max)
  const mag = 10 ** Math.floor(Math.log10((up - min) / ticks))
  const steps = (v: number, s: number) => Math.max(0, Math.ceil(v / s - 1e-9))
  const step = [1, 2, 2.5, 5, 10, 20, 50].map(m => m * mag).find(s => steps(up, s) + steps(-min, s) <= ticks + 1)!
  return { bottom: -steps(-min, step) * step, top: steps(up, step) * step, step }
}

export interface Series { name: string, values: number[], color?: string }

const isGap = (v: unknown) => v == null || v === ''
const toValue = (v: unknown) => (isGap(v) ? Number.NaN : Number(v))

/** `data` as series: a list of numbers is one series, else [{ name, values, color }].
 *  A missing value (null) is NaN: a gap */
/** A flat list of every series' values, split by series again */
export function valuesBySeries(series: Series[], flat: number[]): number[][] {
  let taken = 0
  return series.map(({ values }) => flat.slice(taken, taken += values.length))
}

export function toSeries(data: unknown): Series[] {
  if (!Array.isArray(data) || !data.length) return []
  if (data.every(v => isGap(v) || typeof v === 'number' || (typeof v === 'string' && !Number.isNaN(Number(v)))))
    return [{ name: '', values: data.map(toValue) }]
  return data.filter(s => s && typeof s === 'object').map((s: any) => ({ name: String(s.name ?? ''), values: Array.from(s.values ?? [], toValue), color: s.color }))
}

/** Points of a radar polygon: one value per axis, 0..max on radius r, clockwise from the top */
export function radarPoints(values: number[], max: number, r: number): [number, number][] {
  const n = values.length
  return values.map((v, i) => {
    const a = (i / n) * 2 * Math.PI
    const k = Math.max(0, Math.min(1, v / max)) * r
    return [Math.round(k * Math.sin(a) * 100) / 100 || 0, Math.round(-k * Math.cos(a) * 100) / 100 || 0]
  })
}

/** A compact number for an axis: 1200 → 1.2k, 2500000 → 2.5M */
export function shortNumber(n: number): string {
  if (Math.abs(n) < 1) return String(Number.parseFloat(n.toPrecision(3)))
  const round = (v: number) => Number.parseFloat(v.toFixed(2))
  let i = 0
  while (i < 3 && Math.abs(round(n / 1000 ** i)) >= 1000) i++
  return `${round(n / 1000 ** i)}${['', 'k', 'M', 'G'][i]}`
}

const WIDE = /[\u1100-\u11FF\u2E80-\uD7FF\uF900-\uFAFF\uFF00-\uFF60]/
const charWidth = (c: string) => (WIDE.test(c) ? 1 : 0.6)
/** About how wide a text is in the charts' monospace font (CJK characters are a full em) */
export const textWidth = (text: string, size: number) => [...text].reduce((w, c) => w + charWidth(c), 0) * size

/**
 * The labels under an axis with `slot` room for each, so that none overlap:
 * of a long list every 2nd, 3rd… one (the others ''), in a short one the long
 * ones cut with "…". `widthOf` measures them (useTextWidth).
 */
export function fitLabels(labels: string[], slot: number, size: number, widthOf = textWidth): string[] {
  const room = slot - size * 0.6
  const widest = Math.max(0, ...labels.map(l => widthOf(l, size)))
  if (widest <= room) return labels
  if (labels.length > 10) {
    const every = Math.ceil((widest + size * 0.6) / slot)
    return labels.map((l, i) => (i % every ? '' : l))
  }
  return labels.map((l) => {
    if (widthOf(l, size) <= room) return l
    let cut = [...l]
    while (cut.length > 1 && widthOf(`${cut.join('')}…`, size) > room) cut = cut.slice(0, -1)
    return `${cut.join('').trimEnd()}…`
  })
}

/** Bars start one after another, 60ms apart, all within the first 30% of the
 *  growth however many there are (a CSS transition-delay) */
export const growthDelay = (i: number, count: number) =>
  `min(${i * 60}ms, calc(var(--motion-slow, 1.2s) * ${(0.3 * i / Math.max(1, count - 1)).toFixed(3)}))`

/** The theme's series colors, in order (CSS variables, so they follow light mode and themeConfig) */
export const SERIES_COLORS = ['var(--primary-400)', 'var(--one-dark-cyan)', 'var(--one-dark-yellow)', 'var(--one-dark-green)', 'var(--one-dark-red)', 'var(--secondary-400)']
export const seriesColor = (s: { color?: string }, i: number) => colorValue(s.color) ?? SERIES_COLORS[i % SERIES_COLORS.length]

type Point = [number, number]
const r2 = (n: number) => Math.round(n * 100) / 100

/** The slope at each point of a monotone cubic (Fritsch–Carlson) */
function monotoneSlopes(pts: Point[]) {
  const secants = pts.slice(1).map(([x, y], k) => (y - pts[k][1]) / (x - pts[k][0]))
  const slopes = pts.map((_, k) => {
    const [before = secants[k], after = before] = [secants[k - 1], secants[k]]
    return before * after <= 0 ? 0 : (before + after) / 2
  })
  // no steeper than a circle of radius 3 around the secants allows
  secants.forEach((secant, k) => {
    if (secant === 0) { slopes[k] = 0; slopes[k + 1] = 0; return }
    const length = Math.hypot(slopes[k] / secant, slopes[k + 1] / secant)
    if (length <= 3) return
    slopes[k] *= 3 / length
    slopes[k + 1] *= 3 / length
  })
  return slopes
}

const at = (x: number, y: number) => `${r2(x)},${r2(y)}`

/**
 * An SVG path through the points (x increasing): straight segments, or with
 * `smooth` a monotone cubic: it never overshoots a value, so a peak stays the
 * peak and a flat run stays flat. The line breaks at a gap (y NaN).
 */
export function linePath(pts: Point[], smooth = true): string {
  const gap = pts.findIndex(p => Number.isNaN(p[1]))
  if (gap >= 0) return linePath(pts.slice(0, gap), smooth) + linePath(pts.slice(gap + 1), smooth)
  if (!pts.length) return ''
  const start = `M${at(...pts[0])}`
  if (!smooth || pts.length < 3) return start + pts.slice(1).map(p => `L${at(...p)}`).join('')
  const slopes = monotoneSlopes(pts)
  return start + pts.slice(1).map(([x, y], k) => {
    const [x0, y0] = pts[k]
    const h = (x - x0) / 3
    return `C${at(x0 + h, y0 + slopes[k] * h)} ${at(x - h, y - slopes[k + 1] * h)} ${at(x, y)}`
  }).join('')
}

/** How far along the line (0..1) each point is, by the straight distance */
export function pointFractions(pts: Point[]): number[] {
  const acc = [0]
  for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + (Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) || 0))
  const total = acc[acc.length - 1]
  return acc.map(a => (total ? a / total : 0))
}

const KEYWORDS: Record<string, [number, number, number, number]> = {
  'linear': [0, 0, 1, 1],
  'ease': [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
}

/**
 * When (0..1 of the duration) a transition with this timing function (a
 * computed `transition-timing-function`) reaches `progress`: so something
 * can appear as a drawn line reaches it. Unknown functions count as linear.
 */
export function timeAtProgress(timing: string, progress: number): number {
  const p = Math.max(0, Math.min(1, progress))
  const [x1, y1, x2, y2] = bezierOf(timing)
  return p === 0 ? 0 : bez(x1, x2, solve(y1, y2, p))
}

/**
 * The timing function (a CSS `cubic-bezier()` or keyword) as a JS easing,
 * time (0..1) → progress: for ECharts, so it moves on the theme's curve.
 */
export function easingOf(timing: string): (t: number) => number {
  const [x1, y1, x2, y2] = bezierOf(timing)
  return (t) => {
    const k = Math.max(0, Math.min(1, t))
    return k === 0 || k === 1 ? k : bez(y1, y2, solve(x1, x2, k))
  }
}

function bezierOf(timing: string): [number, number, number, number] {
  const c = /cubic-bezier\(([^)]+)\)/.exec(timing)?.[1].split(',').map(Number)
  return c?.length === 4 && c.every(Number.isFinite) ? c as [number, number, number, number] : KEYWORDS[timing.trim()] ?? KEYWORDS.linear
}

const bez = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3

/** The first curve parameter where the coordinate (control points a, b) reaches v (bisection) */
function solve(a: number, b: number, v: number): number {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (bez(a, b, mid) < v) lo = mid
    else hi = mid
  }
  return hi
}
