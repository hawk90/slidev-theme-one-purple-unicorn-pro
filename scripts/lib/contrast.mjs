// WCAG contrast of a slide's texts (check-contrast.mjs). The page only reads
// (readTexts); what the colors amount to is worked out here.

const NEED = { normal: 4.5, large: 3 }
const DIMMED = 0.75 // below this opacity a text is dimmed on purpose

/** rgb() / rgba(), and color(srgb …), which is what color-mix() computes to */
export function parseColor(css) {
  const [, space, list] = css.match(/(rgba?|color)\((?:srgb )?([^)]+)\)/) ?? []
  if (!space) return null
  const [r, g, b, a = 1] = list.split(/[\s,/]+/).filter(Boolean).map(Number)
  const unit = space === 'color' ? 255 : 1
  return { r: r * unit, g: g * unit, b: b * unit, a }
}

const isOpaque = c => c.a > 0.99

/** `top` blended over an opaque `under` */
export function over(top, under) {
  const mix = channel => top[channel] * top.a + under[channel] * (1 - top.a)
  return { r: mix('r'), g: mix('g'), b: mix('b'), a: 1 }
}

function luminance({ r, g, b }) {
  const [R, G, B] = [r, g, b].map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * R + 0.7152 * G + 0.0722 * B
}

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** The lowest contrast over every combination of the layers' colors */
export function worst(color, layers, base) {
  const backgrounds = layers.reduceRight((unders, layer) => unders.flatMap(under => layer.map(c => over(c, under))), [base])
  return backgrounds.map((bg) => {
    const fg = over(color, bg)
    return { fg, bg, ratio: contrast(fg, bg) }
  }).reduce((low, next) => (next.ratio < low.ratio ? next : low))
}

export const neededFor = ({ size, weight }, need = NEED) => (size >= 24 || (weight >= 700 && size >= 18.66) ? need.large : need.normal)

const isPainted = ({ color, image }) => (parseColor(color)?.a ?? 0) > 0 || image !== 'none'

// Whether what a box puts behind its text can't be told from styles:
// gradient-filled text, a picture, a covering pseudo-element, or backgrounds
// clipped differently (a gradient border: a fill on the padding box over a
// gradient on the border box)
const isUnreadable = ({ image, clip, covers }) =>
  clip === 'text' || (image !== 'none' && (clip.includes(',') || image.includes('url('))) || covers.some(isPainted)

/** The colors a box paints: its gradient's stops (the worst one decides) or
 *  its background color */
function paintOf({ image, color }) {
  const stops = (image.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) ?? []).map(parseColor).filter(Boolean)
  if (stops.length) return stops
  const c = parseColor(color)
  return c && c.a > 0 ? [c] : []
}

/** What is behind a text, front to back down to the first opaque box (each
 *  layer a list of colors), and its opacity; null when it can't be read */
export function behind(boxes) {
  const layers = []
  let opacity = 1
  for (const box of boxes) {
    if (isUnreadable(box)) return null
    opacity *= box.opacity
    const paint = paintOf(box)
    if (!paint.length) continue
    layers.push(paint)
    if (paint.every(isOpaque)) break
  }
  return { layers, opacity }
}

const WHITE = { r: 255, g: 255, b: 255, a: 1 }
const hex = c => `#${[c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** The texts readTexts() found that are below the contrast they need */
export function lowContrast({ texts, backdrop }, need = NEED) {
  const base = backdrop.map(parseColor).find(c => c && isOpaque(c)) ?? WHITE
  return texts.flatMap((t) => {
    const under = behind(t.boxes)
    const color = parseColor(t.color)
    if (!under || under.opacity < DIMMED || !color?.a) return []
    const { ratio, fg, bg } = worst({ ...color, a: color.a * under.opacity }, under.layers, base)
    const needed = neededFor(t, need)
    return ratio + 0.005 < needed ? [{ ratio: ratio.toFixed(2), need: needed, text: t.text.slice(0, 40), fg: hex(fg), bg: hex(bg) }] : []
  })
}

/** Runs in the page: slide `no`'s texts, each with the boxes behind it up to
 *  the slide, and the backgrounds from the slide outwards. A text over a
 *  picture is left out: what it sits on can't be read from styles */
export function readTexts(no) {
  const slide = document.querySelector(`[data-slidev-no="${no}"]`)
  // a parallax picture shows through the slide
  if (!slide || document.querySelector('.deck-parallax')) return { texts: [], backdrop: [] }

  const upFrom = (el, end = null) => (el && el !== end ? [el, ...upFrom(el.parentElement, end)] : [])

  // A ::before / ::after as large as the box (a gradient border, a fill under
  // the text). Small ones (a window's dots, a hover underline) don't matter
  const coversOf = (el) => {
    const { width, height } = el.getBoundingClientRect()
    return ['::before', '::after'].map(which => getComputedStyle(el, which))
      .filter(s => s.content !== 'none' && s.content !== 'normal'
        && Number.parseFloat(s.width) >= width * 0.8 && Number.parseFloat(s.height) >= height * 0.8)
      .map(s => ({ color: s.backgroundColor, image: s.backgroundImage }))
  }
  const boxes = new Map()
  const boxOf = (el) => {
    if (!boxes.has(el)) {
      const s = getComputedStyle(el)
      boxes.set(el, { color: s.backgroundColor, image: s.backgroundImage, clip: s.backgroundClip, opacity: Number(s.opacity), covers: coversOf(el) })
    }
    return boxes.get(el)
  }

  // pictures, and diagrams drawn in SVG (a pyramid's steps)
  const pictures = [...slide.querySelectorAll('img, video, canvas, iframe, svg')]
    .filter(p => !p.closest('.slide-chrome')).map(p => p.getBoundingClientRect()).filter(r => r.width > 8 && r.height > 8)
  const overPicture = r => pictures.some(p => p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top)

  // the first text of each element
  const found = new Map()
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const { parentElement: el, data } = walker.currentNode
    if (data.trim() && !found.has(el)) found.set(el, data.trim())
  }

  const texts = [...found].flatMap(([el, text]) => {
    const rect = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (el.closest('svg, canvas, iframe, .katex, .slidev-code-wrapper pre, .print-only, [aria-hidden="true"]')
      || rect.width < 1 || rect.height < 1 || s.visibility !== 'visible' || overPicture(rect)) return []
    return [{ text, color: s.color, size: Number.parseFloat(s.fontSize), weight: Number(s.fontWeight), boxes: upFrom(el, slide.parentElement).map(boxOf) }]
  })
  return { texts, backdrop: upFrom(slide).map(el => getComputedStyle(el).backgroundColor) }
}
