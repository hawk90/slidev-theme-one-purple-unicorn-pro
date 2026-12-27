// Geometry for the export redraws (print-effects.ts, print-gradient-text.ts).

import { splitList } from './print-canvas.ts'

/** A rectangle in CSS px */
export interface Box { x: number, y: number, w: number, h: number }

export interface Shadow { color: string, x: number, y: number, blur: number, spread: number }

/** Computed box-shadow / text-shadow ("rgb(…) 0px 10px 25px 0px, …"); inset
 *  shadows are left out (the browser draws those fine) */
export function parseShadows(value: string, withSpread: boolean): Shadow[] {
  if (!value || value === 'none') return []
  return splitList(value).flatMap((item) => {
    if (/\binset\b/.test(item)) return []
    const m = item.match(/^(.*?)\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?(?:\s+(-?[\d.]+)px)?$/)
    if (!m) return []
    return [{ color: m[1], x: Number(m[2]), y: Number(m[3]), blur: Number(m[4] ?? 0), spread: withSpread ? Number(m[5] ?? 0) : 0 }]
  })
}

/** How far a shadow reaches past its shape: a CSS blur radius B is a Gaussian
 *  with σ = B/2, which fades out by 3σ */
export const shadowReach = (sh: Shadow) => 1.5 * sh.blur + Math.max(0, sh.spread) + 1

/** The area a set of shadows of a box can reach */
export function shadowBounds(shadows: Shadow[], { x, y, w, h }: Box): Box {
  const left = Math.min(...shadows.map(sh => x + sh.x - shadowReach(sh)))
  const top = Math.min(...shadows.map(sh => y + sh.y - shadowReach(sh)))
  const right = Math.max(...shadows.map(sh => x + w + sh.x + shadowReach(sh)))
  const bottom = Math.max(...shadows.map(sh => y + h + sh.y + shadowReach(sh)))
  return { x: left, y: top, w: right - left, h: bottom - top }
}

/** The box grown by `d` on each side (shrunk when negative) */
export const grown = ({ x, y, w, h }: Box, d: number): Box => ({ x: x - d, y: y - d, w: w + 2 * d, h: h + 2 * d })

/**
 * A CSS linear-gradient's line over a w×h box at (x, 0): it passes through
 * the box center at `angle` degrees (0 = up), and its length makes the
 * corners land on 0% and 100%. Returns the start and end points and length.
 */
export function gradientLine(angle: number, x: number, w: number, h: number) {
  const rad = angle * Math.PI / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const len = Math.abs(w * dx) + Math.abs(h * dy)
  const cx = x + w / 2
  const cy = h / 2
  return { x0: cx - dx * len / 2, y0: cy - dy * len / 2, x1: cx + dx * len / 2, y1: cy + dy * len / 2, len }
}
