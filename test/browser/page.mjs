// Read from the page the tests have open (each runs in the browser).

/** What of slide `no` runs out of it, or out of the component's sides */
export function outside({ no, pastComponent }) {
  const slide = document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)
  const box = slide.getBoundingClientRect()
  const clips = el => /hidden|clip|auto|scroll/.test(getComputedStyle(el).overflow)
  const clipped = (el) => { for (let e = el.parentElement; e && e !== slide; e = e.parentElement) if (clips(e)) return true; return false }
  const name = el => `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]}`
  const past = (r, b, sides) => sides.map(([side, sign]) => [side, Math.round((r[side] - b[side]) * sign)]).filter(([, px]) => px > 2)
  const all = [['left', -1], ['right', 1], ['top', -1], ['bottom', 1]]
  const found = []
  const report = (el, what, over) => { if (over.length) found.push(`${name(el)} ${what} ${over.map(([side, px]) => `${side} ${px}px`).join(', ')}`) }

  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const { currentNode: node } = walker
    const el = node.parentElement
    if (!node.data.trim() || clipped(el) || clips(el) || !el.checkVisibility() || el.closest('.sr-only, .katex-mathml')) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const rect = range.getBoundingClientRect()
    if (!rect.width) continue
    report(el, `"${node.data.trim().slice(0, 12)}" past the slide`, past(rect, box, all))
    const root = [...slide.children].find(c => c.contains(el))
    if (pastComponent && root && root !== el) report(el, `"${node.data.trim().slice(0, 12)}" past ${name(root)}`, past(rect, root.getBoundingClientRect(), all.slice(0, 2)))
  }
  for (const el of slide.querySelectorAll('*')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height || el.closest('svg svg, svg *') || clipped(el) || !el.checkVisibility()) continue
    report(el, 'past the slide', past(rect, box, all))
    const column = pastComponent && el.closest('.narrow')
    if (column) report(el, 'past its column', past(rect, column.getBoundingClientRect(), all.slice(0, 2)))
  }
  return [...new Set(found)].slice(0, 6)
}

/** Values that were never meant to be read */
export function leaks(no) {
  const slide = document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)
  // (inside it: Slidev puts the frontmatter object on the layout itself)
  return [...new Set(slide.innerHTML.match(/\bNaN\b|\bundefined\b|\[object \w+\]|-?\bInfinity\b/g) ?? [])]
}

/** What slide `no` looks like: each element's place, opacity and text. Without
 *  what only tells that something moves, or that an export redrew it */
export function look(no) {
  const PASSING = /\s*\b(slidev-vclick-\S+|step-caption-\S+|click-tabs-glide|print-\S+|anim-\S+|\S+-growing)/g
  const blinks = el => el.getAnimations().some(a => a.effect.getTiming().iterations === Infinity) // a cursor
  const slide = document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)
  const box = slide.getBoundingClientRect()
  const scale = box.width / slide.offsetWidth
  const skipped = 'h1, h1 *, canvas, canvas *, [class*="leave-active"], [class*="leave-active"] *'
  return [...slide.querySelectorAll('*')].filter(el => !el.matches(skipped)).map((el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return {
      name: `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).replace(PASSING, '')}`,
      place: s.display === 'none' || (!r.width && !r.height) ? [] : [r.x - box.x, r.y - box.y, r.width, r.height].map(v => Math.round(v / scale)),
      opacity: blinks(el) ? 1 : Number(s.opacity),
      visibility: s.visibility,
      text: [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(''),
    }
  })
}

/** Animations that run (an endless one counts too) */
export const moving = no => document.getAnimations()
  .filter(a => a.playState === 'running' && a.effect?.target?.closest(`[data-slidev-no="${no}"]`))
  .map(a => `${a.animationName ?? a.transitionProperty ?? 'animation'} on ${a.effect.target.className}`)

/** How two looks differ (Node side), null when they don't: a pixel of
 *  rounding is none */
export function difference(a, b) {
  const same = (x, y) => x.name === y.name && x.text === y.text && x.visibility === y.visibility
    && Math.abs(x.opacity - y.opacity) < 0.05 && x.place.length === y.place.length && x.place.every((v, i) => Math.abs(v - y.place[i]) <= 1)
  if (a.length !== b.length) return `${a.length} elements, then ${b.length}`
  const i = a.findIndex((x, k) => !same(x, b[k]))
  return i < 0 ? null : `${JSON.stringify(a[i])}, then ${JSON.stringify(b[i])}`
}

/** Short words (up to 9 letters) broken over two lines on slide `no` */
export function broken(no) {
  const slide = document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT)
  const found = []
  while (walker.nextNode()) {
    const { currentNode: node } = walker
    if (!node.parentElement.checkVisibility() || node.parentElement.closest('.sr-only, .katex, pre')) continue
    for (const { 0: word, index } of node.data.matchAll(/[\p{L}\p{N}]+/gu)) {
      if (word.length < 2 || word.length > 9) continue
      const range = document.createRange()
      range.setStart(node, index)
      range.setEnd(node, index + word.length)
      if (new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1) found.push(word)
    }
  }
  return found
}
