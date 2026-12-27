// Gradient text (CSS `background-clip: text`) in PDF export.
//
// Chromium writes it into a PDF as text used as a clip, and PDF viewers
// disagree on that: macOS Preview / PDFKit paint the whole gradient box or
// black text, poppler adds hairline box edges; SVG gradient text fails in
// other viewers. Each gradient-text element instead gets a canvas with its text
// painted in its gradient, laid over the original, which stays in place
// (invisible) for layout and text search.
//
// An editable PPTX export (`--format pptx-editable`) instead turns the canvas
// into a picture and the original into a text box, painted with its `color`:
// the title came out twice, the copy in black. PowerPoint text has no
// gradients, so there the text goes back to a solid color (solidifyGradientText).

import { boundsOf, boxIn, colorStops, fillRun, functionArgs, isTransparent, noPseudoClass, overlayCanvas, paddingBox, takeGradientAngle, textRuns } from './print-canvas'
import type { Box } from './print-geometry'
import { gradientLine } from './print-geometry'

export const GRADIENT_DONE = 'data-print-gradient'
export const PSEUDO = 'data-print-pseudo'

export const isGradientText = (s: CSSStyleDeclaration) =>
  s.backgroundClip === 'text' && s.backgroundImage.startsWith('linear-gradient')
  && isTransparent(s.webkitTextFillColor)

// A gradient ::before / ::after (e.g. the quote layout's closing mark) can't be
// measured or covered, so it is replaced by a real span with the same computed
// style and text, which is then redrawn like any other element
export function materializePseudo(el: Element, which: '::before' | '::after', ps: CSSStyleDeclaration) {
  const m = ps.content.match(/^"(.*)"$/s)
  if (!m || !isGradientText(ps)) return
  const span = document.createElement('span')
  for (const prop of ps) {
    if (prop !== 'content') span.style.setProperty(prop, ps.getPropertyValue(prop))
  }
  span.textContent = m[1].replace(/\\(.)/g, '$1')
  span.setAttribute('aria-hidden', 'true')
  span.setAttribute(PSEUDO, '')
  if (which === '::before') el.prepend(span)
  else el.append(span)
  el.classList.add(noPseudoClass(which))
}

// A canvas gradient matching CSS linear-gradient(...) over a w×h box at (x, 0)
// (CSS gradient-line geometry: the line passes through the box center and its
// length makes the corners hit 0% and 100%)
function linearGradient(ctx: CanvasRenderingContext2D, image: string, { x, w, h }: Omit<Box, 'y'>) {
  const args = functionArgs(image)
  const { x0, y0, x1, y1, len } = gradientLine(takeGradientAngle(args), x, w, h)
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  for (const [offset, color] of colorStops(args, len)) g.addColorStop(offset, color)
  return g
}

// One scratch canvas for the gradient fill, reused by every element
let paint: HTMLCanvasElement | null = null

// Room around the text boxes for glyph overhang (italics, swashes)
const OVERHANG = 6

// Where the text is, in the element's coordinates, with room for overhang but
// not past the element's own top left
function textArea(box: ReturnType<typeof paddingBox>, runs: ReturnType<typeof textRuns>): Box {
  const { x, y, w, h } = boxIn(box, boundsOf(runs))
  const left = Math.max(0, x) - OVERHANG
  const top = Math.max(0, y) - OVERHANG
  return { x: left, y: top, w: x + w + OVERHANG - left, h: y + h + OVERHANG - top }
}

/** The background's first tile (at or before 0) and its width over a w wide box */
function tiling(s: CSSStyleDeclaration, w: number) {
  const size = s.backgroundSize.split(' ')[0]
  const width = size.endsWith('px') ? Number.parseFloat(size) : w
  const posX = s.backgroundPositionX
  const pos = posX.endsWith('%') ? (w - width) * Number.parseFloat(posX) / 100 : Number.parseFloat(posX) || 0
  const offset = pos % width
  return { start: offset > 0 ? offset - width : offset, width }
}

// The gradient over the element, tiled like the background, on the scratch
// canvas: with 'source-in' on the text's own, every fill would clear what the
// previous tile left
function paintGradient(target: { canvas: HTMLCanvasElement, res: number }, area: Box, s: CSSStyleDeclaration, { width: w, height: h }: { width: number, height: number }) {
  paint ??= document.createElement('canvas')
  paint.width = target.canvas.width // also clears it
  paint.height = target.canvas.height
  const ctx = paint.getContext('2d')
  if (!ctx) return null
  ctx.scale(target.res, target.res)
  ctx.translate(-area.x, -area.y)
  const tile = tiling(s, w)
  for (let x = tile.start; x < w; x += tile.width) {
    if (x + tile.width < area.x || x > area.x + area.w) continue // outside the canvas
    ctx.fillStyle = linearGradient(ctx, s.backgroundImage, { x, w: tile.width, h })
    ctx.fillRect(x, 0, tile.width, h)
  }
  return paint
}

export function redrawGradientText(el: HTMLElement, s: CSSStyleDeclaration) {
  // The gradient is kept for solidifyGradientText: the element's own is cleared below
  el.setAttribute(GRADIENT_DONE, s.backgroundImage)
  const box = paddingBox(el)
  const runs = textRuns(el, ps => isTransparent(ps.webkitTextFillColor))
  if (!box.width || !box.height || !runs.length) return

  // The canvas covers only the text; the gradient is still laid out over the
  // whole element
  const area = textArea(box, runs)
  const made = overlayCanvas('print-gradient-text', area)
  if (!made) return
  const { canvas, ctx } = made
  const gradient = paintGradient(made, area, s, box)
  if (!gradient) return

  // The text in any solid color, then the gradient only where the text is
  ctx.translate(-area.x, -area.y)
  for (const run of runs) fillRun(ctx, run, box)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(gradient, 0, 0)

  // Only now that the image is complete: keep the original for layout and
  // text selection, hide its paint
  if (s.position === 'static') el.style.position = 'relative'
  el.style.setProperty('background', 'none', 'important')
  el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important')
  el.appendChild(canvas)
}

// The gradient's first color stop
function solidColor(image: string) {
  const args = functionArgs(image)
  takeGradientAngle(args)
  return colorStops(args)[0]?.[1]
}

// For an editable PPTX export: gradient text, redrawn (the canvases are
// dropped) or not yet, is painted in its gradient's first color, nested
// gradient text included
export function solidifyGradientText(root: Document) {
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    const done = el.closest(`[${GRADIENT_DONE}]`)
    if (done && done !== el) continue // handled with its redrawn ancestor
    const s = getComputedStyle(el)
    const image = el.getAttribute(GRADIENT_DONE) ?? (isGradientText(s) ? s.backgroundImage : '')
    const color = image && solidColor(image)
    if (!color) continue
    for (const canvas of el.querySelectorAll('canvas.print-gradient-text')) canvas.remove()
    for (const node of [el, ...el.querySelectorAll<HTMLElement>('*')]) {
      if (!isTransparent(getComputedStyle(node).webkitTextFillColor)) continue
      node.style.setProperty('background', 'none', 'important')
      node.style.setProperty('color', color, 'important')
      node.style.setProperty('-webkit-text-fill-color', color, 'important')
    }
  }
}
