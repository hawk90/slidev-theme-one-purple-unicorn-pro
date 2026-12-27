// The drawn `bg:` patterns (components/internal/SlideBackground.vue): SVG
// pictures used as masks, so the colors stay the theme's. Made once, the same
// every time.

const WIDTH = 980
const HEIGHT = 552

const mask = (body: string, attributes = '') =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${WIDTH} ${HEIGHT}' preserveAspectRatio='xMidYMid slice' ${attributes}>${body}</svg>`)}")`

type Point = [x: number, y: number]
const round = (v: number) => Math.round(v * 10) / 10

/** Some hills and hollows */
const HILLS = [[0.12, 0.2, 0.26, 1], [0.82, 0.12, 0.3, 0.9], [0.62, 0.78, 0.34, 1.1], [0.2, 0.9, 0.24, -0.8], [0.42, 0.42, 0.2, -0.6], [1, 0.6, 0.22, -0.7]]
export function heightAt(x: number, y: number): number {
  return HILLS.reduce((sum, [cx, cy, r, h]) => {
    const dx = (x / WIDTH - cx) * WIDTH / HEIGHT
    const dy = y / HEIGHT - cy
    return sum + h * Math.exp(-(dx * dx + dy * dy) / (r * r))
  }, 0) + 0.06 * Math.sin(x / 90) * Math.cos(y / 70)
}

/** The lines where `field` is `level` (marching squares), each as its points */
export function contour(field: (x: number, y: number) => number, level: number, cell: number, width = WIDTH, height = HEIGHT): Point[][] {
  const key = ([x, y]: Point) => `${round(x)},${round(y)}`
  const next = new Map<string, Point[]>()
  const join = (a: Point, b: Point) => {
    for (const [from, to] of [[a, b], [b, a]]) next.set(key(from), [...next.get(key(from)) ?? [], to])
  }
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      const corners: Point[] = [[x, y], [x + cell, y], [x + cell, y + cell], [x, y + cell]]
      const v = corners.map(([cx, cy]) => field(cx, cy) - level)
      const cuts: Point[] = []
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        if ((v[i] < 0) === (v[j] < 0)) continue
        const t = v[i] / (v[i] - v[j])
        cuts.push([corners[i][0] + (corners[j][0] - corners[i][0]) * t, corners[i][1] + (corners[j][1] - corners[i][1]) * t])
      }
      for (let i = 0; i + 1 < cuts.length; i += 2) join(cuts[i], cuts[i + 1])
    }
  }
  const lines: Point[][] = []
  const take = (from: string): Point | undefined => {
    const to = next.get(from)?.pop()
    if (to) next.set(key(to), next.get(key(to))!.filter(p => key(p) !== from))
    return to
  }
  // open lines first, from an end; then the closed ones
  const starts = [...next.keys()].sort((a, b) => next.get(a)!.length % 2 === next.get(b)!.length % 2 ? 0 : next.get(a)!.length % 2 ? -1 : 1)
  for (const start of starts) {
    while (next.get(start)?.length) {
      const line: Point[] = [start.split(',').map(Number) as Point]
      for (let p = take(start); p; p = take(key(p))) line.push(p)
      lines.push(line)
    }
  }
  return lines
}

/** Through the middles of the parts, so the corners are gone; a ring's start too */
function smooth(line: Point[]) {
  const closed = Math.hypot(line[0][0] - line.at(-1)![0], line[0][1] - line.at(-1)![1]) < 0.2
  const at = (p: Point) => p.map(round).join(' ')
  const middle = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const start = closed ? middle(line[0], line[1]) : line[0]
  const through = closed ? [...line.slice(1), line[1]] : [...line.slice(1), line.at(-1)!]
  return `M${at(start)}${through.slice(0, -1).map((p, i) => `Q${at(p)} ${at(middle(p, through[i + 1]))}`).join('')}`
}

function contours() {
  const levels = Array.from({ length: 13 }, (_, i) => -0.75 + i * 0.15)
  return mask(levels.map((level, i) =>
    `<path d='${contour(heightAt, level, 14).filter(line => line.length > 12).map(smooth).join('')}' stroke-width='${i % 4 === 0 ? 1.7 : 0.9}'/>`).join(''), 'fill=\'none\' stroke=\'#000\'')
}

/** Dots on a slanted grid, larger toward the lower right corner */
function halftone() {
  const step = 15
  const dots: string[] = []
  for (let row = 0; row * step * 0.5 < HEIGHT + step; row++) {
    for (let x = row % 2 ? step / 2 : 0; x < WIDTH + step; x += step) {
      const y = row * step * 0.5
      const near = (x / WIDTH) * 0.62 + (y / HEIGHT) * 0.62 + 0.07 * Math.sin(x / 120 + y / 85) - 0.52
      const r = Math.min(1, Math.max(0, near / 0.72)) ** 0.8 * step * 0.31
      if (r > 0.45) dots.push(`<circle cx='${round(x)}' cy='${round(y)}' r='${round(r)}'/>`)
    }
  }
  return mask(dots.join(''))
}

const made: Record<string, string> = {}
const ART: Record<string, () => string> = { contours, halftone }

/** The mask of a drawn pattern; undefined for those that are CSS alone */
export const artOf = (pattern: string): string | undefined =>
  ART[pattern] && (made[pattern] ??= ART[pattern]())
