// A text's letters, words or lines, each where it is on the slide. The text
// itself stays whole: an effect lays its pieces over it while it moves and
// takes them away again, so wrapping, copying and search never change.

export type Unit = 'letter' | 'word' | 'line'

export interface Rect { x: number, y: number, w: number, h: number }
/** `from`: the element whose text it is (its style), or that is a piece itself */
export interface Glyph extends Rect { text: string, from: Element, whole?: boolean }
/** `order`: its turn; pieces of one word or line in different styles share it */
export interface Piece extends Glyph { order: number }

/** Shown as one piece, whatever the unit: what isn't plain text */
const WHOLE = 'code, kbd, img, svg, .katex, .badge'

let segmenter: Intl.Segmenter
/** What a reader takes for one letter: a Hangul syllable, an emoji */
export const letters = (text: string) => [...(segmenter ??= new Intl.Segmenter()).segment(text)].map(s => s.segment)

const isSpace = (g: Glyph) => !g.whole && !g.text.trim()
const sameLine = (a: Rect, b: Rect) => Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < Math.min(a.h, b.h) / 2

/** Glyphs in reading order, cut where a new turn begins */
function turnsOf(glyphs: Glyph[], unit: Unit): Glyph[][] {
  const turns: Glyph[][] = []
  let last: Glyph | undefined // the one the turn goes on from
  for (const g of glyphs) {
    const space = isSpace(g)
    if (last && unit !== 'letter' && sameLine(last, g) && !(space && unit === 'word')) turns.at(-1)!.push(g)
    else if (!space) turns.push([g])
    else last = undefined
    if (!space) last = g
  }
  return turns
}

/** The glyphs of one turn as few pieces as their styles allow */
function joined(turn: Glyph[], order: number): Piece[] {
  const pieces: Piece[] = []
  for (const g of turn) {
    const piece = pieces.at(-1)
    if (piece && isSpace(g)) {
      piece.text += g.text
    }
    else if (piece && !g.whole && !piece.whole && piece.from === g.from) {
      piece.text += g.text
      piece.w = g.x + g.w - piece.x
    }
    else {
      pieces.push({ ...g, order })
    }
  }
  return pieces.map(p => ({ ...p, text: p.whole ? p.text : p.text.trimEnd() }))
}

/** Glyphs in reading order, joined into the pieces of a unit */
export const piecesOf = (glyphs: Glyph[], unit: Unit): Piece[] => turnsOf(glyphs, unit).flatMap(joined)

/** Slides are scaled; everything here is in the slide's own pixels, from the
 *  corner of `origin` (an absolutely placed element: a wrapped inline one has
 *  no corner of its own) */
function ruler(root: HTMLElement, origin: Element) {
  const { x, y } = origin.getBoundingClientRect()
  const scale = root.getBoundingClientRect().width / root.offsetWidth || 1
  return (r: DOMRect): Rect => ({ x: (r.x - x) / scale, y: (r.y - y) / scale, w: r.width / scale, h: r.height / scale })
}

/** The letters in `root`, each with its place */
export function glyphsIn(root: HTMLElement, origin: Element): Glyph[] {
  const place = ruler(root, origin)
  const glyphs: Glyph[] = []
  const range = document.createRange()
  const read = (node: Node) => {
    if (node instanceof Element) {
      if (node.matches(WHOLE)) glyphs.push({ ...place(node.getBoundingClientRect()), text: '', from: node, whole: true })
      else node.childNodes.forEach(read)
      return
    }
    if (!(node instanceof Text)) return
    let at = 0
    for (const text of letters(node.data)) {
      range.setStart(node, at)
      range.setEnd(node, at += text.length)
      const r = [...range.getClientRects()].at(-1)
      if (r?.width) glyphs.push({ ...place(r), text, from: node.parentElement! })
    }
  }
  root.childNodes.forEach(read)
  return glyphs
}

const FONT = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariantNumeric', 'fontFeatureSettings', 'fontVariationSettings', 'letterSpacing', 'textTransform', 'textShadow', 'textDecoration', 'color'] as const

/** A gradient that fills text sits on an element around it (a title): each
 *  piece gets the part of it that is behind */
function gradientBehind(el: Element) {
  for (let e: Element | null = el; e && !e.classList.contains('slidev-layout'); e = e.parentElement) {
    const s = getComputedStyle(e)
    if (s.webkitBackgroundClip === 'text') return { box: e, image: s.backgroundImage }
  }
  return null
}

/** The part of a title's gradient that is behind a piece, in the piece's pixels */
export interface Paint extends Rect { image: string }

/** Gives `el` the part of the gradient around `from` that is behind `place`:
 *  what moves is drawn apart from the title, whose own gradient misses it */
export function paintBehind(el: HTMLElement, from: Element, place: Rect, root: HTMLElement, origin: Element): Paint | null {
  const behind = gradientBehind(from)
  if (!behind) return null
  const box = ruler(root, origin)(behind.box.getBoundingClientRect())
  const paint = { ...box, x: box.x - place.x, y: box.y - place.y, image: behind.image }
  Object.assign(el.style, {
    backgroundImage: paint.image, backgroundSize: `${paint.w}px ${paint.h}px`, backgroundPosition: `${paint.x}px ${paint.y}px`,
    backgroundRepeat: 'no-repeat', webkitBackgroundClip: 'text', backgroundClip: 'text', webkitTextFillColor: 'transparent',
  })
  return paint
}

/** An element that looks as the piece does, to lay over it in `origin` */
export function overlayPiece(piece: Piece, root: HTMLElement, origin: Element): { el: HTMLElement, paint: Paint | null } {
  const el = piece.whole ? piece.from.cloneNode(true) as HTMLElement : document.createElement('span')
  Object.assign(el.style, { position: 'absolute', left: `${piece.x}px`, top: `${piece.y}px`, margin: '0', whiteSpace: 'pre' })
  if (piece.whole) {
    Object.assign(el.style, { width: `${piece.w}px`, height: `${piece.h}px`, boxSizing: 'border-box' })
    return { el, paint: null }
  }
  const s = getComputedStyle(piece.from)
  for (const k of FONT) el.style[k] = s[k]
  el.style.lineHeight = `${piece.h}px`
  el.textContent = piece.text
  return { el, paint: paintBehind(el, piece.from, piece, root, origin) }
}
