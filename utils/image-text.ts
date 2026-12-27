// A picture inside the letters of a title (layouts/poster.vue), painted on a
// canvas over the text: PDF viewers draw CSS `background-clip: text` wrongly
// (print-gradient-text.ts). The text stays in place, unseen.

import { boundsOf, boxIn, fillRun, overlayCanvas, paddingBox, textRuns } from './print-canvas'

/** Paints `picture` into the letters of `el`, covering them; returns how to undo it */
export function fillWithImage(el: HTMLElement, picture: HTMLImageElement): () => void {
  const box = paddingBox(el)
  const runs = textRuns(el, () => true)
  if (!box.width || !runs.length) return () => {}
  const text = boxIn(box, boundsOf(runs))
  const area = { x: text.x - 6, y: text.y, w: text.w + 12, h: text.h }
  const made = overlayCanvas('poster-image', area, 2)
  if (!made) return () => {}
  const { canvas, ctx } = made
  ctx.translate(-area.x, -area.y)
  for (const run of runs) fillRun(ctx, run, box)
  ctx.globalCompositeOperation = 'source-in'
  const scale = Math.max(area.w / picture.naturalWidth, area.h / picture.naturalHeight)
  const [w, h] = [picture.naturalWidth * scale, picture.naturalHeight * scale]
  ctx.drawImage(picture, area.x + (area.w - w) / 2, area.y + (area.h - h) / 2, w, h)
  const before = el.getAttribute('style')
  Object.assign(el.style, { position: 'relative', background: 'none', webkitTextFillColor: 'transparent' })
  el.append(canvas)
  return () => {
    canvas.remove()
    if (before === null) el.removeAttribute('style')
    else el.setAttribute('style', before)
  }
}
