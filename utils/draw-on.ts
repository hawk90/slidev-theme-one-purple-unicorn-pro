// <DrawOn>: a stroke drawn up to a length, its own dashes kept. Pure, so it
// is tested (test/draw-on.test.ts).

/** A computed `stroke-dasharray` as numbers; [] for a solid stroke (or one in %) */
export function parseDashes(value: string): number[] {
  const list = value.split(/[\s,]+/).filter(Boolean)
  const n = list.map(v => (v.endsWith('%') ? Number.NaN : Number.parseFloat(v)))
  if (!n.length || n.some(v => !(v >= 0)) || !n.some(v => v > 0)) return []
  return n.length % 2 ? [...n, ...n] : n
}

/**
 * The dash array that shows the first `length` of a stroke `total` long,
 * dashed as `dashes` starting at `offset` (its stroke-dashoffset, which stays
 * set): the pattern up to there, then a gap to the end.
 */
export function dashesUpTo(length: number, total: number, dashes: number[] = [], offset = 0): number[] {
  const rest = total + 1
  const period = dashes.reduce((a, b) => a + b, 0)
  // too fine to list (thousands of dashes): drawn solid, its dashes come at the end
  if (!period || (total / period) * dashes.length > 4000) return [length, rest]
  const end = (((offset % period) + period) % period) + length
  const out: number[] = []
  let at = 0
  for (let i = 0; at < end; i = (i + 1) % dashes.length) {
    out.push(Math.min(dashes[i], end - at))
    at += dashes[i]
  }
  // ends on a gap that reaches past the stroke's end
  if (out.length % 2) out.push(rest)
  else out[out.length - 1] += rest
  return out
}
