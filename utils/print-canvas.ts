// Shared pieces for redrawing slide effects as images in PDF export
// (see print-export.ts): canvas setup, CSS value parsing, text measurement.

import type { Box } from './print-geometry.ts'

const RESOLUTION = 4 // canvas pixels per CSS pixel (text and rings)

// "transparent", rgba(…, 0) or color(… / 0); not rgb(255, 0, 0), whose last
// channel is 0 too
export const isTransparent = (color: string) =>
  color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color)

// Split a CSS list at top-level commas: "a, f(b, c), d" → ["a", "f(b, c)", "d"]
export function splitList(value: string) {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of value) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' }
    else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

// Arguments of a CSS function: "linear-gradient(90deg, red, blue)" → ["90deg", "red", "blue"]
export const functionArgs = (value: string) =>
  splitList(value.slice(value.indexOf('(') + 1, value.lastIndexOf(')')))

// Color stops "color [pos%]" as [offset 0..1, color]; missing offsets are
// spread evenly between their neighbours, as CSS does
export function colorStops(args: string[], length = 1) {
  const stops = args.map((a) => {
    const m = a.match(/^(.*?)(?:\s+(-?[\d.]+)(%|px|deg))?$/)!
    const pos = m[2] === undefined
      ? null
      : m[3] === '%' ? Number(m[2]) / 100 : m[3] === 'deg' ? Number(m[2]) / 360 : Number(m[2]) / length
    return { color: m[1], pos }
  })
  if (stops[0].pos === null) stops[0].pos = 0
  if (stops.at(-1)!.pos === null) stops.at(-1)!.pos = 1
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].pos !== null) continue
    let j = i
    while (stops[j].pos === null) j++
    const a = stops[i - 1].pos!
    const b = stops[j].pos!
    for (let k = i; k < j; k++) stops[k].pos = a + (b - a) * (k - i + 1) / (j - i + 1)
  }
  return stops.map(s => [Math.min(1, Math.max(0, s.pos!)), s.color] as const)
}

// The padding box of `el` in viewport coordinates, and the slide's scale
// (slides are scaled with a transform, layout sizes are not)
export function paddingBox(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const zoom = el.offsetWidth ? r.width / el.offsetWidth : 1
  return {
    left: r.left + el.clientLeft * zoom,
    top: r.top + el.clientTop * zoom,
    width: el.clientWidth,
    height: el.clientHeight,
    zoom,
  }
}

// A viewport rectangle in the coordinates of a padding box
export function boxIn(box: ReturnType<typeof paddingBox>, r: { left: number, top: number, right: number, bottom: number }): Box {
  return {
    x: (r.left - box.left) / box.zoom,
    y: (r.top - box.top) / box.zoom,
    w: (r.right - r.left) / box.zoom,
    h: (r.bottom - r.top) / box.zoom,
  }
}

// The canvas features the redraw uses (Chromium 99+, Safari 16.4+, Firefox
// 112+); without them effects are left to the CSS
export const canRedraw = () =>
  typeof CanvasRenderingContext2D !== 'undefined'
  && 'roundRect' in CanvasRenderingContext2D.prototype
  && 'createConicGradient' in CanvasRenderingContext2D.prototype

// Browsers refuse larger canvases (and then draw nothing), so big areas get a
// lower resolution
const MAX_SIDE = 8192
const MAX_AREA = 32 * 1024 * 1024

// An absolutely placed canvas covering a box of its parent, drawn at
// `resolution` canvas pixels per CSS pixel (less if it would be too big).
// null when no canvas can be made; the caller then leaves the CSS as it is.
export function overlayCanvas(className: string, { x, y, w, h }: Box, resolution = RESOLUTION) {
  if (!(w > 0 && h > 0)) return null
  const res = Math.min(resolution, MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(MAX_AREA / (w * h)))
  const canvas = document.createElement('canvas')
  canvas.className = className
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = Math.max(1, Math.ceil(w * res))
  canvas.height = Math.max(1, Math.ceil(h * res))
  Object.assign(canvas.style, {
    position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
    maxWidth: 'none', // the CSS reset's 100% would squeeze one wider than its host
    pointerEvents: 'none',
  })
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(res, res)
  return { canvas, ctx, res }
}

// Corner radii [top-left, top-right, bottom-right, bottom-left] in px
export const cornerRadii = (s: CSSStyleDeclaration) =>
  [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]
    .map(v => Number.parseFloat(v) || 0)

export function roundRect(ctx: CanvasRenderingContext2D, { x, y, w, h }: Box, radii: number[]) {
  const max = Math.min(w, h) / 2
  ctx.roundRect(x, y, w, h, radii.map(r => Math.max(0, Math.min(r, max))))
}

interface TextRun { text: string, parent: Element, left: number, top: number, right: number, bottom: number }

let range: Range // created on first use (the module also loads outside the browser)
function charRect(node: Text, i: number) {
  range.setStart(node, i)
  range.setEnd(node, i + 1)
  const r = range.getClientRects()[0]
  return r && r.width > 0 ? r : null
}

function textNodes(el: Element) {
  const nodes: Text[] = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes
}

const ownTextNodes = (el: Element) => [...el.childNodes].filter((n): n is Text => n.nodeType === Node.TEXT_NODE)

// A text's white space collapsed as the browser did; an edge space stays only
// if it was rendered (it is when the text continues after inline content)
function collapsed(node: Text, whiteSpace: string) {
  if (whiteSpace.startsWith('pre') || whiteSpace === 'break-spaces') return node.data
  let text = node.data.replace(/[\t\n\f\r ]+/g, ' ')
  if (text.startsWith(' ') && !charRect(node, 0)) text = text.slice(1)
  const end = node.data.trimEnd().length
  if (text.endsWith(' ') && (end === 0 || !charRect(node, end))) text = text.slice(0, -1)
  return text
}

// A text node that wraps: measured per character to find its line breaks
function wrappedRuns(node: Text, parent: Element) {
  const runs: TextRun[] = []
  for (let i = 0; i < node.data.length; i++) {
    const r = charRect(node, i)
    if (!r) continue // collapsed white space
    let run = runs.at(-1)
    if (!run || Math.abs(r.top - run.top) > 1) {
      run = { text: '', parent, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      runs.push(run)
    }
    run.text += node.data[i]
    run.right = r.right
    run.bottom = Math.max(run.bottom, r.bottom)
  }
  return runs
}

// Text inside `el` as laid out, one run per line, for the text nodes whose
// parent passes `accept` (only `el`'s own text nodes when `own`)
export function textRuns(el: Element, accept: (parent: CSSStyleDeclaration) => boolean, own = false) {
  range ??= document.createRange()
  return (own ? ownTextNodes(el) : textNodes(el)).flatMap((node): TextRun[] => {
    const parent = node.parentElement!
    const ps = getComputedStyle(parent)
    if (!accept(ps)) return []
    range.selectNodeContents(node)
    const lines = [...range.getClientRects()].filter(r => r.width > 0)
    if (lines.length > 1) return wrappedRuns(node, parent)
    return lines.map(({ left, top, right, bottom }) => ({ text: collapsed(node, ps.whiteSpace), parent, left, top, right, bottom }))
  })
}

// Draw a text run with its parent's font at the laid-out position, stretched
// to the laid-out width; `origin`: the canvas's (0, 0) in the viewport
export function fillRun(ctx: CanvasRenderingContext2D, run: TextRun, origin: { left: number, top: number, zoom: number }) {
  const ps = getComputedStyle(run.parent)
  ctx.font = `${ps.fontStyle} ${ps.fontWeight} ${ps.fontSize} ${ps.fontFamily}`
  ctx.letterSpacing = ps.letterSpacing === 'normal' ? '0px' : ps.letterSpacing
  const m = ctx.measureText(run.text)
  ctx.save()
  ctx.translate((run.left - origin.left) / origin.zoom, (run.top - origin.top) / origin.zoom + m.fontBoundingBoxAscent)
  if (m.width > 0) ctx.scale((run.right - run.left) / origin.zoom / m.width, 1)
  ctx.fillText(run.text, 0, 0)
  ctx.restore()
}

// The class that hides a pseudo-element once it is redrawn (animations.css)
export const noPseudoClass = (which: '::before' | '::after') =>
  which === '::before' ? 'print-no-before' : 'print-no-after'

// The rectangle around a set of boxes (text runs, in viewport coordinates)
export function boundsOf(boxes: { left: number, top: number, right: number, bottom: number }[]) {
  return {
    left: Math.min(...boxes.map(b => b.left)),
    top: Math.min(...boxes.map(b => b.top)),
    right: Math.max(...boxes.map(b => b.right)),
    bottom: Math.max(...boxes.map(b => b.bottom)),
  }
}

const SIDES: Record<string, number> = {
  'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270,
  'to top right': 45, 'to right top': 45, 'to bottom right': 135, 'to right bottom': 135,
  'to bottom left': 225, 'to left bottom': 225, 'to top left': 315, 'to left top': 315,
}

/** A linear-gradient's direction in degrees (180 when unset), taken off the
 *  front of its arguments so the color stops remain */
export function takeGradientAngle(args: string[]) {
  const a = args[0]
  if (/^-?[\d.]+(deg|turn|rad)$/.test(a)) {
    args.shift()
    const v = Number.parseFloat(a)
    return a.endsWith('turn') ? v * 360 : a.endsWith('rad') ? v * 180 / Math.PI : v
  }
  if (a in SIDES) return SIDES[args.shift()!]
  return 180
}
